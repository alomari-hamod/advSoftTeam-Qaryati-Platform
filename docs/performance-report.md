# Village performance report

## Original baseline

These measurements came from the original k6 runs on the local API. The original workload scripts and outputs are preserved in [performance](../performance).

| Workload | VUs | Mean (ms) | P95 (ms) | Requests/s | Requests | Error rate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Read | 5 | 9.12 | 13.88 | 9.80 | 295 | 0% |
| Read | 25 | 14.87 | 34.70 | 48.21 | 1,469 | 0% |
| Read | 50 | 15.63 | 42.12 | 96.20 | 2,935 | 0% |
| Read | 100 | 13.23 | 27.65 | 193.88 | 5,900 | 0% |
| Authenticated create | 5 | 17.35 | 29.39 | 9.62 | 290 | 0% |

## Query evidence and optimization

The paginated request executes a filtered count and a page query concurrently. Prisma then fetches governorate and alias data in batches. The count query supports the existing exact total and page count. The unpaginated route reuses the same search and filtering predicates.

The full relation loads fetched village geography, historical overview, timestamps, and unused governorate and alias metadata. The list mapper discards these fields. Using a Prisma projection confines the results to the fields consumed by the public mapper and the keys Prisma needs for relation hydration. The [captured Prisma SQL and result sizes](../performance/village-projection-profile.json) show the same three SELECTs for the page and its relations. Across the same 20 rows in one repeatable-read transaction, the serialized Prisma results dropped from 18,654 to 4,674 bytes, a **74.94% reduction**. This measures the returned objects before API mapping and serves as a proxy for materialized data volume. The SQL column lists independently show reduced database projection width.

Read-only `EXPLAIN (ANALYZE, BUFFERS)` on an equivalent village search and sort used a sequential village scan and top-N heapsort for the synthetic fixture. All 791 rows matched, and the alias relation was empty. PostgreSQL reported 0.461 ms before and 0.485 ms after on the same plan shape. The plan excludes Prisma relation hydration and the separate count query. This high-match term and small fixture provide little evidence that an additional index would help. The optimization adds no index, cache, or pagination changes.

## Controlled HTTP comparison

Windows, Node.js 24.22.1, Prisma 6.19.0, k6 2.4.0, and the same local PostgreSQL instance were used. Each run used a fresh PostgreSQL schema with 791 synthetic matching villages and one governorate, plus an isolated administrator account. Both runs used compiled NestJS with `NODE_ENV=production`, the same API port and unchanged k6 request patterns. Each scenario ran for 30 seconds with 0.5 seconds of think time per iteration. The read request searched `Perf-` on page 1 with a limit of 20. The write scenario created uniquely named villages using an admin token obtained through login.

The comparison captures the list projection change before adding transactional audit writes and HTTP logging. Positive percentages indicate improvement. Latency uses the relative reduction from before. Throughput uses the relative increase from before.

| Workload | VUs | Mean ms before → after | P95 ms before → after | Requests/s before → after | Requests before → after | Error rate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Read | 5 | 11.25 → 18.61 (−65.42%) | 11.83 → 28.17 (−138.12%) | 9.73 → 9.54 (−1.94%) | 296 → 291 | 0% → 0% |
| Read | 25 | 9.38 → 14.86 (−58.42%) | 18.44 → 52.66 (−185.57%) | 48.71 → 48.07 (−1.30%) | 1,475 → 1,467 | 0% → 0% |
| Read | 50 | 12.86 → 32.12 (−149.77%) | 29.91 → 119.68 (−300.13%) | 96.95 → 93.03 (−4.05%) | 2,950 → 2,836 | 0% → 0% |
| Read | 100 | 44.93 → 19.63 (+56.31%) | 124.58 → 59.90 (+51.92%) | 181.38 → 190.57 (+5.06%) | 5,572 → 5,813 | 0% → 0% |
| Authenticated create | 5 | 35.53 → 20.73 (+41.65%) | 74.49 → 33.04 (+55.65%) | 9.32 → 9.58 (+2.87%) | 280 → 290 | 0% → 0% |

The read workload regressed at 5, 25, and 50 VUs and improved at 100 VUs. The write route code was identical in both compiled versions, yet its latency varied substantially. Each load level has one observed pair, with the database, server, and load generator sharing a workstation. The fixture is small and has no aliases. These conditions limit causal conclusions about HTTP latency. The reproducible improvement is reduced data retrieval. A consistent latency gain across load levels remains unverified.

## Reproduction

Compile each revision with `npm run build` and run the corresponding label in a clean output directory or checkout. The benchmark runner reads the original scripts, redirects their requests to the isolated API on port 31057, and refuses to overwrite saved benchmarks. It retains the isolated schemas. The database connection must point to localhost and allow creation of schemas.

```sh
node --env-file=.env performance/run-controlled.cjs before
node --env-file=.env performance/run-controlled.cjs after
node --env-file=.env performance/profile-village-projection.cjs
```

Raw k6 summaries and the read-only plan outputs use `controlled-before-*` and `controlled-after-*` under [performance](../performance).

## Final implementation verification

The final build includes the village projection, transactional audit writes, and structured HTTP logging. One compiled production-mode build was reused across three sequential repetitions on the same Windows workstation with Node.js 24.22.1, Prisma 6.19.0, PostgreSQL 17.4, and k6 2.4.0.

Each repetition launched a fresh API process on port 31057 and used a newly migrated schema seeded with the same 791 synthetic villages, one governorate, and an administrator. After a readiness read and administrator login, each repetition ran village search at 5, 25, 50, and 100 VUs, then authenticated village creation at 5 VUs. Each workload ran for 30 seconds with 0.5 seconds of think time per iteration. The API process output was discarded in all three repetitions, as in the earlier controlled comparison. Logging still ran, with no downstream log collector in the test path. A five-second pause separated repetitions.

```powershell
npm.cmd run build
foreach ($run in 1..3) {
  node --env-file=.env performance/run-controlled.cjs "final-$run"
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
  if ($run -lt 3) { Start-Sleep -Seconds 5 }
}
```

### Results across three repetitions

Latency and throughput are medians of the three per-run values, with minimum–maximum in parentheses. The p95 column summarizes the three reported p95 values. Request counts and error rates combine all three runs.

| Workload | VUs | Mean latency (ms) | P95 (ms) | Requests/s | Total requests | HTTP error rate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Read | 5 | 13.35 (12.40–13.50) | 16.71 (13.72–17.21) | 9.70 (9.70–9.71) | 885 | 0.00% |
| Read | 25 | 14.91 (14.37–18.15) | 33.94 (23.50–37.92) | 48.07 (47.62–48.22) | 4,387 | 0.00% |
| Read | 50 | 15.48 (13.42–21.10) | 35.51 (28.02–65.91) | 96.07 (94.70–96.81) | 8,768 | 0.00% |
| Read | 100 | 20.09 (16.78–79.22) | 56.30 (48.66–310.85) | 190.26 (170.68–192.31) | 16,863 | 0.00% |
| Authenticated create | 5 | 26.20 (24.46–28.72) | 38.68 (37.23–73.68) | 9.48 (9.44–9.52) | 860 | 0.00% |

All 31,763 HTTP requests passed their expected-status checks. The 15 raw k6 summaries and three SQL plans are saved as `controlled-final-1-*`, `controlled-final-2-*`, and `controlled-final-3-*` in [performance](../performance).

### Comparison with the archived controlled runs

Each cell shows the percentage change in the final median relative to the **pre-optimization baseline / projection-only run**, using the archived values above. A positive latency change means slower responses. A positive throughput change means more requests per second.

| Workload | VUs | Mean latency change | P95 change | Throughput change |
| --- | ---: | ---: | ---: | ---: |
| Read | 5 | +18.7% / −28.3% | +41.3% / −40.7% | −0.3% / +1.6% |
| Read | 25 | +59.0% / +0.3% | +84.1% / −35.5% | −1.3% / 0.0% |
| Read | 50 | +20.4% / −51.8% | +18.7% / −70.3% | −0.9% / +3.3% |
| Read | 100 | −55.3% / +2.3% | −54.8% / −6.0% | +4.9% / −0.2% |
| Authenticated create | 5 | −26.3% / +26.4% | −48.1% / +17.1% | +1.8% / −1.0% |

- **Reads at 5–50 VUs.** All three runs had higher mean latency and lower throughput than the pre-optimization baseline at each load. P95 was higher in all three runs at 5 and 25 VUs, and in two of three at 50 VUs. Compared with the projection-only run, all three repetitions had lower p95 at these loads.
- **Reads at 100 VUs.** Median p95 was 54.8% lower than the pre-optimization baseline and 6.0% lower than the projection-only run. The first repetition reached 310.85 ms p95 and 170.68 requests/s. The other two came in under 57 ms p95 and exceeded 190 requests/s. The earlier 100-VU improvement did not hold in every repetition.
- **Authenticated creates at 5 VUs.** Every final repetition had higher mean latency and p95 and lower throughput than the projection-only run. Median p95 rose from 33.04 ms to 38.68 ms (+17.1%). Against the pre-optimization baseline, every final repetition was faster on both latency measures and handled more requests per second. The final write path includes audit persistence and request logging, but this comparison cannot isolate their individual costs.

The three final SQL plans retained the sequential village scan and top-N sort, with execution times of 0.648, 1.248, and 0.749 ms for the representative query. That query excludes the count and relation loads. The client, API, and database shared one workstation, the fixture contains no aliases, and each historical controlled comparison used one run. The results show repeatable differences at several load levels and substantial variation at 100 VUs. They do not establish a database bottleneck or predict production latency.
