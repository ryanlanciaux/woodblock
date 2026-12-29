# Working on Small Press

Keep artistic sessions outside the repository. Never import a generated program into Node. The only execution path for artwork is the restricted renderer. Keep gallery assets, sketches, local configuration, device identifiers, installation state and logs under SMALLPRESS_HOME outside Git. Use synthetic test fixtures only. Do not push or deploy. Run pnpm exec tsc and pnpm test after changes. Build both firmware environments when changing the USB contract. Never flash hardware as part of tests.
