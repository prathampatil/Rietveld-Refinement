"""Tallies the output of rruff.js: python3 rruff_sum.py <output files>"""
import json
import sys

R = [json.loads(l) for f in sys.argv[1:] for l in open(f)]
part = lambda a, b: f'{len(a)} of {len(b)} ({100 * len(a) / max(1, len(b)):.1f}%)'
few = lambda r: r['pk'][0] < r['pk'][1] / 2  # what makes the page warn
bad = [r for r in R if 'err' in r]; R = [r for r in R if 'err' not in r and r.get('pk')]; K = [r for r in R if r['known']]; U = [r for r in R if not r['known']]
print('could not be read:', [(r['name'], r['err']) for r in bad])
print('structure in the library:', len(K), 'scans of', len({r['name'] for r in K}), 'minerals')
print('  right one first', part([r for r in K if r['first']], K), 'listed', part([r for r in K if r['listed']], K), 'nothing wrong beside it', part([r for r in K if r['alone']], K))
print('warned that under half the peaks are explained: right answers', part([r for r in K if r['first'] and few(r)], [r for r in K if r['first']]), 'wrong ones', part([r for r in K if not r['first'] and few(r)], [r for r in K if not r['first']]), 'structure not in the library', part([r for r in U if few(r)], U))
