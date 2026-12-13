import unittest, tempfile, json
from pathlib import Path
from datetime import date
from tools.research_release import PUBLIC, PROOFS, validate, article, news_inventory
FRIDAY=date(2026,12,11)
def fixture():
    row={k:"synthetic QA only" for k in PUBLIC}
    row.update(slug="qa-synthetic",sourceUrl="https://example.invalid/paper",sourceDate="2026-12-10",edition=str(FRIDAY),category="科技",grade="B",score=90,priority="P1",inventorySha256="test",verificationNote="Synthetic fixture only; not a genuine research article.")
    row.update({k:True for k in PROOFS})
    return row
class TestResearch(unittest.TestCase):
    def gate(self,rows,existing=None,titles=None,urls=None,day=FRIDAY):
        return validate(rows,existing or [],titles or set(),urls or set(),"test",day)
    def test_valid_and_private_fields_removed(self):
        row=fixture(); row["privateNotes"]="SECRET TEST ONLY"
        output=self.gate([row])[0]
        self.assertEqual(set(output),set(PUBLIC))
        self.assertNotIn("SECRET",article(output))
    def test_all_proofs_required(self):
        for proof in PROOFS:
            with self.subTest(proof=proof):
                row=fixture(); row[proof]=False
                with self.assertRaises(ValueError): self.gate([row])
    def test_threshold(self):
        for field,value in [("grade","C"),("score",79),("priority","P2"),("score",True),("score",101),("sourceDate","2027-01-01"),("inventorySha256","stale"),("slug","../escape"),("sourceUrl","javascript:alert(1)")]:
            row=fixture();row[field]=value
            with self.subTest(field=field):
                with self.assertRaises(ValueError):self.gate([row])
    def test_friday_and_count(self):
        for rows,day in [([],FRIDAY),([fixture()]*4,FRIDAY),([fixture()],date(2026,12,12))]:
            with self.assertRaises(ValueError):self.gate(rows,day=day)
    def test_duplicate(self):
        row=fixture()
        for kwargs in [{"urls":{"example.invalid/paper"}},{"existing":[{**row,"edition":"2026-12-04"}]},{"existing":[row]}]:
            with self.assertRaises(ValueError):self.gate([row],**kwargs)
        with self.assertRaises(ValueError):self.gate([row,row])
    def test_html_escape(self):
        row=fixture();row["title"]="<script>alert(1)</script>"
        output=article(self.gate([row])[0])
        self.assertIn("&lt;script&gt;",output)
        self.assertNotIn("<script>alert",output)
        self.assertIn('rel="canonical"',output)
    def test_missing_archive_blocks(self):
        with tempfile.TemporaryDirectory() as d:
            with self.assertRaises(ValueError):news_inventory(Path(d))
if __name__=="__main__":unittest.main()
