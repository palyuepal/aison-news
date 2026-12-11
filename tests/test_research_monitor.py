import unittest, hashlib
from tools.research_monitor import check, transition, validate_receipt

def digest(s):return hashlib.sha256(s).hexdigest()
R={k:digest(b"good") for k in ("research.html","data/research-published.json","sitemap.xml")}
class Monitor(unittest.TestCase):
    def test_retry_recovers(self):
        count=[0]
        def get(path):
            count[0]+=1
            return b"bad" if count[0]<=3 else b"good"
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
    def test_missing_artifact_and_invalid_paths(self):
        for invalid in ({},{"../secret":digest(b"x")},{**R,"https://elsewhere.test":digest(b"x")}):
            with self.assertRaises(ValueError):validate_receipt(invalid)
    def test_fetch_failure(self):
        def fail(path):raise OSError("test failure")
        self.assertEqual(len(check(R,fail,1,0)[0]),3)
if __name__=="__main__":unittest.main()
