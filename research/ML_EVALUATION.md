# Machine-learning evaluation: a documented negative result

Question: could a learned model choose rendering quality for the 3D scene better than the existing hand-written "Adaptive" rule?

Method (run by agent F; reviewed by the owner):
- Five model families (LightGBM, XGBoost, CatBoost, HistGradientBoosting, MLP), each as a learned and a hybrid candidate: ten candidates.
- 540 completed CPU training trials on measured performance profiles, including GPU and software renderers, with independent data splits.
- Acceptance gates fixed before testing: frame-budget violation rate and robustness across hardware.

Result:
- All ten candidates failed the gates. Example at 16.7 / 33.3 / 50 ms budgets: best hybrid 0.333 / 0.243 / 0.175 violation rate versus Adaptive 0.330 / 0.233 / 0.155 (lower is better).
- An "Adaptive+" variant passed offline on 798 cases but was worse on motion at 16.7 ms, and in the browser its median calibration took 3,035 ms versus 1,967 ms (about 1.07 s more).
- No threshold was relaxed to force a pass. The existing Adaptive rule stayed the default and no model file shipped.

Why it matters: an attractive offline score was not enough to justify deployment; the browser measurement and the pre-set gates decided.

Evidence: evidence/evidence.json (metrics ml_trials, ml_reject, ml_calibration; QA record "V5 ML research"). The original disposition report is in the private repository.
