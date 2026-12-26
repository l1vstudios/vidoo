# Google Flow Automation & Asset Pipeline Policy

## Strict Asset Mapping & Isolation
1. **Immutable Asset Identity**: Every generation task uses strict `projectId`, `assetId`, `assetType`, `assetName`, `jobId`, `attemptId`, and `generationVersion`. Never rely on array indices or global mutable variables.
2. **Cache Isolation**: `imageJobIdentity` binds asset hashes strictly to individual `assetId` to prevent cache collision or cross-character image duplication (e.g. Ibu Ratna, Kevin, and Siti).
3. **Organized Persistent Storage**: Successfully generated images are saved to user Downloads under organized subfolders:
   `Downloads/Vidoo/<TaskName>__<ProjectId>/<assetType>/<assetId>/v<Version>__<JobId>.png`
4. **Regeneration (`Generate Ulang`)**: Completed actions support on-demand regeneration (`Generate Ulang`) which increments `generationVersion` and isolates outputs safely.
5. **Automatic Recovery**: The backend incorporates auto-clamping for dialogue timing and fallback execution for robust generation flow.
