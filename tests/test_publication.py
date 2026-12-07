import copy
import json
from pathlib import Path
import sys
import tempfile
import unittest
from datetime import datetime
from zoneinfo import ZoneInfo
from unittest.mock import patch
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
import publication as p
import check_freshness as f
import check_live_publish as live
import deployment_state as ds

class PublicationTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.date = '2026-11-20'
        for kind in ('daily', 'editorial'):
            dest = self.root / 'content' / kind
            dest.mkdir(parents=True)
            (dest / (self.date+'.json')).write_bytes((p.ROOT / 'content' / kind / (self.date+'.json')).read_bytes())

    def test_missing_pair_fails(self):
        (self.root/'content/editorial'/f'{self.date}.json').unlink()
        with self.assertRaises(FileNotFoundError): p.receipt(self.date, self.root)

    def test_valid_ten_and_smaller_editorial_editions(self):
        self.assertEqual(p.receipt(self.date,self.root)['storyCount'],10)
        file=self.root/'content/daily'/f'{self.date}.json'
        file.write_text(json.dumps(json.loads(file.read_text())[:6]))
        self.assertEqual(p.receipt(self.date,self.root)['storyCount'],6)

    def test_invalid_rank_date_top3_and_unverified_fail(self):
        daily=self.root/'content/daily'/f'{self.date}.json'
        original=json.loads(daily.read_text())
        for key,value in [('rank',2),('date','2026-11-19'),('verified',False),('sourceUrl','http://bad')]:
            rows=copy.deepcopy(original); rows[0][key]=value
            daily.write_text(json.dumps(rows))
            with self.assertRaises((ValueError,SystemExit)): p.receipt(self.date,self.root)
        daily.write_text(json.dumps(original))
        meta=self.root/'content/editorial'/f'{self.date}.json'
        obj=json.loads(meta.read_text());obj['top3Ids'][0]='unknown'
        meta.write_text(json.dumps(obj))
        with self.assertRaises(SystemExit): p.receipt(self.date,self.root)

    def test_build_schema_fields_gate_and_report_all(self):
        daily=self.root/'content/daily'/f'{self.date}.json'
        rows=json.loads(daily.read_text())
        rows[0]['audienceImpact']['worker']=9
        rows[1]['audienceImpact']={'sme':'high'}
        rows[2]['actionVerdict']='bogus'
        rows[3]['aisonScore']=42
        daily.write_text(json.dumps(rows))
        with self.assertRaises(ValueError) as ctx: p.receipt(self.date,self.root)
        message=str(ctx.exception)
        for fragment in ('audienceImpact.worker','audienceImpact.sme','actionVerdict','aisonScore'):
            self.assertIn(fragment,message)

    def test_due_boundary_and_delayed_start(self):
        for hour,expected in [(7,'2026-11-19'),(8,'2026-11-20'),(23,'2026-11-20')]:
            self.assertEqual(p.due_date(datetime(2026,11,20,hour,tzinfo=ZoneInfo('Asia/Hong_Kong'))),expected)

    def test_same_ids_changed_copy_does_not_verify(self):
        rows=json.loads((self.root/'content/daily'/f'{self.date}.json').read_text())
        responses=['window.AISON_STATUS = {"editionDate":"2026-11-20"};',
                   'window.AISON_NEWS = '+json.dumps(rows)+';',
                   json.dumps({'editionDate':self.date,'dailySha256':'wrong','commitSha':'a'*40})]
        with patch.object(f,'ROOT',self.root), patch.object(f,'DAILY_DIR',self.root/'content/daily'), patch.object(f,'fetch_text',side_effect=responses):
            ok,message=f.validate_live(self.date)
        self.assertFalse(ok);self.assertIn('receipt differs',message)

    def test_public_receipt_and_artifact_hashes(self):
        import hashlib
        rows=json.loads((self.root/'content/daily'/f'{self.date}.json').read_text())
        artifacts={name: name+' content' for name in ('data/latest.js','data/editorial.js','index.html','daily.html')}
        published=p.receipt(self.date,self.root)
        published['commitSha']='a'*40
        published['artifacts']={name:hashlib.sha256(text.encode()).hexdigest() for name,text in artifacts.items()}
        responses=['window.AISON_STATUS = {"editionDate":"2026-11-20"};',
                   'window.AISON_NEWS = '+json.dumps(rows)+';',json.dumps(published)]
        raw_responses=[v.encode() for v in artifacts.values()]+[artifacts['index.html'].encode()]
        for tamper in (False,True):
            data=raw_responses.copy()
            if tamper: data[3]=b'stale landing page'
            with patch.object(f,'ROOT',self.root),patch.object(f,'DAILY_DIR',self.root/'content/daily'),patch.object(f,'fetch_text',side_effect=responses*2),patch.object(f,'fetch_bytes',side_effect=data*2):
                ok,message=f.validate_live(self.date)
            self.assertEqual(ok,not tamper,message)
        with patch.object(f,'ROOT',self.root),patch.object(f,'DAILY_DIR',self.root/'content/daily'),patch.object(f,'fetch_text',side_effect=responses*2),patch.object(f,'fetch_bytes',side_effect=raw_responses+raw_responses[:-1]+[b'stale ordinary home']):
            ok,message=f.validate_live(self.date)
        self.assertFalse(ok);self.assertIn('ordinary:',message)
        changed={**published,'commitSha':'b'*40}
        with patch.object(f,'ROOT',self.root),patch.object(f,'DAILY_DIR',self.root/'content/daily'),patch.object(f,'fetch_text',side_effect=responses+responses[:2]+[json.dumps(changed)]),patch.object(f,'fetch_bytes',side_effect=raw_responses*2):
            ok,message=f.validate_live(self.date)
        self.assertFalse(ok);self.assertIn('commits differ',message)
        with patch.object(f,'ROOT',self.root),patch.object(f,'DAILY_DIR',self.root/'content/daily'),patch.object(f,'fetch_text',side_effect=responses):
            ok,message=f.validate_live(self.date,'b'*40)
        self.assertFalse(ok);self.assertIn('publication commit differs',message)

    def test_default_monitor_date_uses_due_edition_before_0800(self):
        with patch.object(p,'due_date',return_value='2026-11-19'), \
             patch.object(f,'hk_today',return_value='2026-11-20',create=True), \
             patch.object(f,'validate_source',return_value=(True,'ok')) as validate, \
             patch.object(sys,'argv',['check_freshness','--source-only']):
            f.main()
        validate.assert_called_once_with('2026-11-19')

    def test_effective_date_prefers_due_then_latest_then_none(self):
        with patch.object(p,'due_date',return_value='2026-11-20'):
            self.assertEqual(p.effective_date(root=self.root),'2026-11-20')
        with patch.object(p,'due_date',return_value='2026-11-21'):
            self.assertEqual(p.effective_date(root=self.root),'2026-11-20')
        (self.root/'content/editorial'/f'{self.date}.json').unlink()
        with patch.object(p,'due_date',return_value='2026-11-21'):
            self.assertIsNone(p.effective_date(root=self.root))

    def test_main_falls_back_to_latest_when_due_edition_missing(self):
        import io, contextlib
        out=io.StringIO()
        with patch.object(p,'due_date',return_value='2026-11-21'), \
             patch.object(sys,'argv',['publication','--source-root',str(self.root)]), \
             contextlib.redirect_stdout(out):
            p.main()
        self.assertIn('"editionDate": "2026-11-20"', out.getvalue())

    def test_main_explicit_date_stays_strict(self):
        with patch.object(sys,'argv',['publication','--date','2026-11-21','--source-root',str(self.root)]):
            with self.assertRaises(FileNotFoundError): p.main()

    def test_live_detects_changed_body_link_and_active_flag(self):
        row={'id':'test','publishedAt':'2026-11-20T08:00:00+08:00','title':'same',
             'summary':'current facts','sourceUrl':'https://example.com/source','active':True}
        for key,value in [('summary','outdated facts'),('sourceUrl','https://example.com/old'),('active',False)]:
            changed=dict(row); changed[key]=value
            with self.subTest(key=key):
                self.assertNotEqual(live.signature([row]),live.signature([changed]))

    def test_network_failure_never_reports_live_success(self):
        with patch.object(live,'items_from_source',return_value=[]), patch.object(live,'items_from_public',side_effect=OSError('offline')), patch.object(sys,'argv',['check_live_publish']):
            with self.assertRaises(SystemExit): live.main()

class DeploymentStateTests(unittest.TestCase):
    def test_pending_tracks_same_id_and_never_redispatches(self):
        now=datetime.fromisoformat('2026-12-07T01:00:00+00:00')
        run={'databaseId':42,'status':'in_progress','createdAt':'2026-12-07T00:30:00Z','event':'workflow_dispatch'}
        self.assertEqual(ds.decide([run],'2026-12-07',now)['state'],'pending')
        self.assertEqual(ds.decide([run],'2026-12-07',now)['runId'],42)
        self.assertEqual(ds.decide([run],'2026-12-07',datetime.fromisoformat('2026-12-07T02:00:00+00:00'))['state'],'failed')
    def test_cap_and_completed_run(self):
        now=datetime.fromisoformat('2026-12-07T01:00:00+00:00')
        run={'databaseId':42,'status':'completed','createdAt':'2026-12-07T00:30:00Z','event':'workflow_dispatch'}
        self.assertEqual(ds.decide([run],'2026-12-07',now)['state'],'dispatch')
        self.assertEqual(ds.decide([run,{**run,'databaseId':43}],'2026-12-07',now)['state'],'failed')
    def test_live_ordinary_cache_mismatch(self):
        row={'id':'test','publishedAt':'2026-12-07T00:00:00Z'}
        with patch.object(live,'items_from_source',return_value=[row]),patch.object(live,'items_from_public',side_effect=[[row],[]]),patch.object(sys,'argv',['check_live_publish']):
            with self.assertRaises(SystemExit): live.main()

if __name__ == '__main__': unittest.main()
