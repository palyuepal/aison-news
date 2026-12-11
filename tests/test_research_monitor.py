import unittest, hashlib
from tools.research_monitor import check, transition, validate_receipt, hash_payload

def digest(s):return hashlib.sha256(s).hexdigest()
def sitemap(extra=""):
    return ('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://aison.hk/research.html</loc></url>'+extra+'</urlset>').encode()
def good(path):
    return sitemap() if path=="sitemap.xml" else b"good"
R={k:hash_payload(k,good(k)) for k in ("research.html","data/research-published.json","sitemap.xml")}
class Monitor(unittest.TestCase):
    def test_retry_recovers(self):
        count=[0]
        def get(path):
            count[0]+=1
            return b"bad" if count[0]<=3 else good(path)
        bad,n=check(R,get,3,0,lambda x:None)
        self.assertEqual((bad,n),([],2))
    def test_dedup_and_recovery(self):
        bad,n=check(R,lambda x:b"bad",3,0,lambda x:None)
        self.assertEqual(n,3);self.assertEqual(len(bad),3)
        state,event=transition(R,bad,{})
        self.assertEqual(event,"failure")
        state,event=transition(R,bad[:1],state)
        self.assertEqual(event,"suppressed")
        state,event=transition(R,[],state)
        self.assertEqual(event,"recovered")
        self.assertEqual(transition(R,[],state)[1],"healthy")
    def test_daily_changes_do_not_trigger_research_incident(self):
        other='<url><loc>https://aison.hk/news/new-daily.html</loc></url>'
        self.assertEqual(hash_payload("sitemap.xml",sitemap(other)),R["sitemap.xml"])
        research='<url><loc>https://aison.hk/research-new.html</loc></url>'
        self.assertNotEqual(hash_payload("sitemap.xml",sitemap(research)),R["sitemap.xml"])
        with self.assertRaises(ValueError):hash_payload("sitemap.xml",b"<urlset/>")
    def test_missing_artifact_and_invalid_paths(self):
        for invalid in ({},{"../secret":digest(b"x")},{**R,"https://elsewhere.test":digest(b"x")}):
            with self.assertRaises(ValueError):validate_receipt(invalid)
    def test_fetch_failure(self):
        def fail(path):raise OSError("test failure")
        self.assertEqual(len(check(R,fail,1,0)[0]),3)
if __name__=="__main__":unittest.main()
