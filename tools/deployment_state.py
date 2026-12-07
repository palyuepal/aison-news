#!/usr/bin/env python3
"""Read-only decision for serialized sentinel recovery, using durable run history."""
import argparse
import json
import sys
from datetime import datetime, timedelta, timezone

def decide(runs, edition, now=None):
    now=now or datetime.now(timezone.utc)
    cutoff=datetime.fromisoformat(edition+'T00:00:00+08:00')
    def created(run):
        return datetime.fromisoformat(run['createdAt'].replace('Z','+00:00'))
    active=sorted((r for r in runs if r['status']!='completed'),key=created,reverse=True)
    if active:
        run=active[0]
        state='pending' if now-created(run)<timedelta(minutes=70) else 'failed'
        return {'state':state,'runId':run['databaseId'],'reason':'active deployment' if state=='pending' else 'active deployment overdue'}
    attempts=[r for r in runs if r['event']=='workflow_dispatch' and created(r)>=cutoff]
    if len(attempts)>=2:
        return {'state':'failed','runId':max(attempts,key=created)['databaseId'],'reason':'daily redeploy cap'}
    return {'state':'dispatch','runId':None,'reason':'public check failed, no active deployment'}

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--date',required=True);args=p.parse_args()
    print(json.dumps(decide(json.load(sys.stdin),args.date)))
