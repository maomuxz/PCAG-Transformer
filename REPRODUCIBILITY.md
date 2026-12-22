# Evidence and reproducibility

[PCAG](README.md) · [中文](README.zh.md) · [Mathematical notes](EVIDENCE.md)

This guide separates the comparisons visible in the figures from checks that require the underlying run records. The [public checks](#public-checks) work directly in this repository.

## Exploration

The intervention rescales a ReLU hidden layer's weights and bias by a positive factor and divides the next layer's weights by that factor. The experiment retains the momentum buffers. It compares the subsequent training trajectories at a fixed update count.

Panel A covers **8 scales × 30 paired seeds = 240 runs**. Each point is the mean validation cross-entropy at update 10,000. Bars are separate 95% Student intervals across seeds. The selected log scale per intervention was −0.075. Choosing the scale on these runs makes this an exploratory comparison.

<picture>
  <source media="(max-width: 640px)" srcset="docs/figures/rescaling-narrow.svg">
  <img alt="A. Mean validation losses for eight log scales. B. All 30 paired differences at the selected scale are negative." src="docs/figures/rescaling.svg" width="100%">
</picture>

## Confirmation

Panel B shows the prespecified comparison from **4 conditions × 30 new seeds = 120 runs**. Each point is a paired difference, selected intervention minus the zero-scale control. Points are sorted by difference and all 30 lie below zero. The control and intervention means were 2.134703 and 2.110932.

## Paired interval

The estimate was −0.023771 with a 95% interval of [−0.027694, −0.019848]. For the 30 paired differences, the half-width is the two-sided Student critical value at 29 degrees of freedom times the sample standard deviation of the differences divided by √30. The two studies reused the same validation text. The comparison tests new seeds at the same step, leaving elapsed time and transfer to new text open.

## Transformer protocol

Every update covers 16,384 supervised positions on a character-level corpus. Compare methods within a fixed hardware configuration, model, grouping of positions and quality target. Changing from one to four microbatches can change how differentials accumulate. The relevant comparison at each grouping uses the same grouping on both sides.

- **Original** uses the reference computation graph.
- **Packed** writes the gradients through rotary position encoding into the packed projection gradient.
- **Replay** retains the GELU input and recomputes its pointwise output for the backward pass.

### Timing and memory

Timing covers training and validation after compilation, graph capture and warm-up. The ranges span two execution orders. Peak differences concern allocated tensor memory for each method measured separately. They do not estimate total device occupancy. Each row uses its own paired reference.

| Microbatches | Reference | Tested path | Peak reduction | Change in time to target |
|---:|---|---|---:|---:|
| 1 | Original | Packed | 48 MiB | 15.27–15.33% less |
| 1 | Original | Packed + replay | 96 MiB | 10.41–10.99% less |
| 1 | Packed | Packed + replay | 48 MiB | 6.68–6.82% more |
| 4 | Packed | Packed + replay | 13.32 MiB | 2.47–2.79% less |

The last two comparisons isolate the effect of adding replay to the same implementation. It saved memory at both groupings, and the direction of the time effect reversed. No general speed guarantee follows.

### Quality checks

All three held-out seeds confirmed the validation target at update 48. Within the tested configurations the validation curves matched, as did sampled fingerprints of parameters, gradients and both optimizer moments. Sampling cannot certify every intermediate floating-point operation.

## Optimizer updates

On the MLP benchmark at batch size 512, sharing AdamW's clock and bias corrections saved 10.02–11.61% of warm time to target against the PyTorch 2.11 fused implementation. In the character-model comparison from that study, about 60% less optimizer time did not consistently deliver 5% less total time.

## Negative results

Removing 73 redundant directions on the image classification task increased total AdamW time by 4.43%. Block recomputation roughly halved peak allocation for 16,384 positions in one microbatch while increasing time to target by 22.30–23.60%. Both outcomes motivate comparing total cost under a common quality condition.

## Public checks

Run the following from this repository root with Python 3.12. It reads the 30 plotted points, checks the pairing summary to plotting precision, and checks the capacity calculations given the stated class counts. These checks establish internal consistency. Reproducing training or enumerating the classes needs the corresponding research artifacts.

```python
from statistics import mean, stdev
from xml.etree import ElementTree

assert (8 * 30, 4 * 30) == (240, 120)
assert round(2.110932 - 2.134703, 6) == -0.023771
for name in ("rescaling", "rescaling-narrow"):
    svg = ElementTree.parse(f"docs/figures/{name}.svg")
    # The zero line is y=108 and a loss change of -0.01 adds 42.7 units.
    delta = [(108 - float(p.get("cy"))) / 4270 for p in svg.iter()
             if p.get("class") == "ink halo"]
    assert len(delta) == 30 and max(delta) < 0
    m = mean(delta)
    h = 2.045229642 * stdev(delta) / len(delta)**0.5
    expected = (-0.023771, -0.027694, -0.019848)
    assert all(abs(x - y) < 2e-6 for x, y in zip((m, m-h, m+h), expected))
assert (182 - 1).bit_length() == 8
assert (142_800_896**5 - 1).bit_length() == 136 == 17 * 8
```

## Cover

The cover is an analytic illustration, separate from the training measurements. We consider a scalar quadratic $f(x)=\lambda x^2/2$ with the heavy-ball recurrence

$$
x_{k+1}=(1+\beta-\eta\lambda)x_k-\beta x_{k-1}.
$$

Take $r=\exp(-0.026)$, $\beta=r^2$ and $\eta\lambda=1+\beta-2r\cos\theta$. The two characteristic roots are $r\exp(\pm i\theta)$. The initial conditions $x_0=1$ and $x_{-1}=\cos(\theta)/r$ select the solution

$$
x_k(\theta)=r^k\cos(k\theta).
$$

For $j=0,\ldots,44$, set $u=j/44$ and $\theta=0.07+0.8u$ radians. These 45 modes share the same current coordinate. The curvature and the preceding coordinate vary, so the drawing does not isolate a causal effect of either one. The cover projects $(k,u,x_k)$ to $(415+655t+140u,\,93+244u-143x_k-107t)$ with $t=k/35$. The drawing samples the continuous extension at 126 evenly spaced values of $t$ from 0 to 1 and crops the result to the frame. Only integer $k$ represent optimizer updates.

## Archive

The original research archive retains the implementation name `PCAG-Transformer`. The early name Per-Coordinate Adaptive Gradient and the original experiment identifiers are preserved for traceability. This repository contains the research overview, figures and reading notes. The following IDs identify revisions in the separate archive.

| Material | Archive revision |
|---|---|
| Rescaling study, protocol audit and original terminology | `a45d4065fc71a37a9b275885d0cc0df8be73299b` |
| Unit-circle observations | `6758309d7c02b45a7357707064107ebf1e2ae631` |
| State bounds, optimizer and recomputation studies | `7d41ce850d593e35340f65ba5a3e92d265b9827b` |
| Transformer comparisons and coding counts | `b8be0a0172444cf82aa399911dacd25862295f07` |

<details>
<summary><strong>Original archive commands · requires access to the corresponding revision</strong></summary>

In the rescaling archive, use its locked uv environment and Lean toolchain. These commands recompute the rescaling summary, build the formalized results and check 19 historical evidence records. The default suite skips `check_pcag`, which requires local originals. These commands do not launch training.

```sh
uv run --isolated --frozen --only-group numerical python -B tools/gsod/check_e.py
lake build
uv run --isolated --frozen --only-group numerical python -B tools/gsod/check_all.py
```

For the Transformer comparison, run the following from the root of the matching archive revision with Python 3.12 and its numerical records. A GPU and the training corpus are unnecessary for this step.

```sh
python -B experiments/v2026.12.22/codex/r9/gpu/records.py
```

</details>

For a replication question, specify the claim, revision and comparison of interest in an email to [research@pcag-lab.org](mailto:research@pcag-lab.org).
