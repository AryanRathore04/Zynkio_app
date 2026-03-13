## 2024-05-22 - Optimize Data Fetching Relations
**Learning:** Fetching an entire collection (e.g., `Service.find({ isActive: true })`) to join with a subset of another collection (e.g., top 100 Vendors) is a major scalability bottleneck (O(N) vs O(M)).
**Action:** Always filter relation queries using the IDs from the parent subset (e.g., `Service.find({ vendorId: { $in: vendorIds } })`), even if it requires breaking `Promise.all` parallelism into sequential steps (Waterfall is better than massive payload).
