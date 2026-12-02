# ShotLog performance audit

The production Vite build was tested locally in Chrome. Dashboard and unfiltered history read contiguous run IDs at a pinned block. Author-filtered history and attestation history use bounded event ranges. Tables and circuit displays cap rendered outcomes. The artifact parser bounds file bytes, nesting and item counts. Dashboard, run details, comparison and the simulator example are loaded as separate route chunks.

## Local measurements

The tested build used Node `24.11.1`, Vite `6.4.6` and the pinned app lockfile. The primary JavaScript chunk was approximately 494 kB before gzip and 152 kB after gzip. The homepage display image uses known width and height and is served locally with the build.

Three homepage samples were recorded at 390 and 1440 px. The local run used a loopback preview with the browser cache available between samples. This lab setup is useful for checking layout movement and route costs. Published service targets need real network, device and field data.

| Scope | Status | Result |
|---|---|---|
| Local largest contentful paint and cumulative layout shift | PASS | Median LCP was 136 ms at 390 px and 124 ms at 1440 px. CLS was 0 across all six samples. |
| Production LCP, INP and CLS | NOT TESTED | Collect representative field percentiles against LCP 2.5 s, INP 200 ms and CLS 0.1. |
| Throughput, sustained RPC usage and recovery | NOT TESTED | Define the load profile and validate failover, monitoring and recovery at production scale. |

[Production performance requirements](PRODUCTION_PRD.md#13-performance-and-scalability), [Core Web Vitals guidance](https://web.dev/articles/vitals).
