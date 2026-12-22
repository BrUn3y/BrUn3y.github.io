#!/usr/bin/env python3
"""Snapshot public GitHub PRs, issues, and participation outside the profile's own repos."""

from datetime import datetime
import re
from urllib.parse import urlencode

from refresh_site_data import ROOT, github_api, save_json

ACCOUNT = 'BrUn3y'
PAGE_SIZE = 100


def search(query):
    items = []
    page = 1
    while True:
        params = urlencode({
            'q': f'{query} is:public -user:{ACCOUNT}',
            'sort': 'created', 'order': 'desc', 'per_page': PAGE_SIZE, 'page': page,
        })
        result = github_api(f'search/issues?{params}')
        total = result['total_count']
        if result['incomplete_results'] or total > 1000:
            raise RuntimeError('GitHub search did not return complete results')
        batch = result['items']
        items.extend(batch)
        if len(items) >= total or not batch:
            break
        page += 1
    if len({item['id'] for item in items}) != len(items) or len(items) != total:
        raise RuntimeError('GitHub search changed during pagination; try again')
    return items


def normalize(item, participated):
    match = re.fullmatch(r'https://github\.com/([\w-]+/[\w.-]+)/(pull|issues)/(\d+)', item['html_url'], re.ASCII)
    if not match:
        raise ValueError('Unexpected GitHub contribution URL')
    repo, path, number = match.groups()
    if repo.split('/')[0].casefold() == ACCOUNT.casefold():
        raise ValueError('Unexpected contribution to an owned repository')
    resource = 'pr' if path == 'pull' else 'issue'
    merged = item.get('pull_request', {}).get('merged_at')
    state = 'merged' if merged else item['state']
    if state not in {'open', 'closed', 'merged'}:
        raise ValueError('Unexpected GitHub contribution state')
    date = item['updated_at'] if participated else item['created_at']
    datetime.fromisoformat(date.replace('Z', '+00:00'))
    return {
        'repo': repo, 'number': int(number), 'kind': 'participation' if participated else resource,
        'resource': resource, 'state': state, 'date': date,
        'title': ' '.join(item['title'].split()),
    }


def main():
    authored = search(f'author:{ACCOUNT}')
    comments = search(f'commenter:{ACCOUNT} -author:{ACCOUNT}')
    reviews = search(f'reviewed-by:{ACCOUNT} -author:{ACCOUNT} is:pr')
    contributions = {item['id']: normalize(item, True) for item in comments + reviews}
    contributions.update((item['id'], normalize(item, False)) for item in authored)
    entries = sorted(contributions.values(), key=lambda item: (item['date'], item['repo'], item['number']), reverse=True)
    save_json(ROOT / 'site/contributions.json', {'entries': entries})
    print(f'GitHub: {len(entries)} public contributions in {len({item["repo"] for item in entries})} repositories.')


if __name__ == '__main__':
    main()
