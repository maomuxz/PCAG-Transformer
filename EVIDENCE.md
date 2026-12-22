# Mathematical notes

[PCAG](README.md) · [中文](README.zh.md) · [Experiments and reproducibility](REPRODUCIBILITY.md)

The six questions concern a single decision. Given the current network and an observation of its optimizer, which update should we pay for? The identities and examples below show what can and cannot be inferred before measuring a training run. The research conjectures are stated separately on the [project page](README.md#research-framework).

## Conjugacy

**Conditional calculation.** Write the reference parameter as $\theta=B u$ with fixed invertible $B$. The chain rule gives $g_u=B^\top g_\theta$. For a momentum buffer that accumulates gradients with scalar coefficients, initialize $m_u=B^\top m_\theta$ and use the same data, step sizes and history coefficients. The buffer relation persists by induction. If the reference update is $-\eta P_\theta m_\theta$, use

$$
P_u = B^{-1}P_\theta B^{-\top},
\qquad B(-\eta P_u m_u)=-\eta P_\theta m_\theta .
$$

This calculation identifies a mechanism for transporting a complete update. Transporting only the gradient buffer while retaining an identity preconditioner would introduce $BB^\top$ in the reference update. A general rescaling changes that factor.

For a positive scalar $c$, the identity $\mathrm{ReLU}(cz)=c\,\mathrm{ReLU}(z)$ gives a second distinction. Scaling the incoming affine map by $c$ and the outgoing weights by $1/c$ preserves the current network function. [The rescaling experiment](REPRODUCIBILITY.md#exploration) asks what happens when subsequent updates can differ.

## State and observation

**Lower-bound principle.** If two histories yield the same observation and require different unique actions, a deterministic controller using only that observation must fail on at least one. A binary distinction suffices for a specified pair. For prediction with tolerance $\tau$, any two continuations whose readouts differ by more than $2\tau$ at the same prefix require distinct messages by the triangle inequality. A decision rule can group some histories whose precise readouts differ.

**Adam example.** Take zero initial moments, decay coefficients strictly between zero and one and two freely chosen gradients. Set $g_2=-\beta_1 g_1$. Then

$$
m_2=0,\qquad v_2=(1-\beta_2)(\beta_2+\beta_1^2)g_1^{\odot 2}.
$$

On the positive orthant of dimension $d$, the second moment determines $g_1$. A continuous code that allows exact recovery given $m_2$ must therefore be injective on this open set. Invariance of domain rules out fewer than $d$ continuous coordinates, by padding a shorter code with zeros. This argument does not apply to arbitrary discrete codes or to gradients constrained to a particular dataset.

The four-step binary-target study asks a different question about finite messages for decisions versus readouts. Extending its separation to longer horizons is open. The E1 unit-circle line within D1 studies how histories become distinguishable through successive observations. Pair-dependent observability alone gives no uniform finite-precision guarantee.

## Time-dependent operators

**First-order calculation.** For zero initial momentum, write the buffer as a sum of past gradients with scalar coefficients $a_{ts}$. For losses on the model output let $g_s=J_s^\top r_s$. The current linearization gives

$$
J_t\Delta\theta_t=-\eta_t\sum_{s\le t}a_{ts}\,J_tP_tJ_s^\top r_s .
$$

The term with $s=t$ uses the instantaneous kernel. For Adam, the realized preconditioner itself depends on history. The expression along that history does not imply linear dependence on arbitrary gradient sequences. Along an absolutely continuous output path, the finite change integrates the directional derivative over the step. For piecewise smooth networks the integral must account for changes of activation region.

## Hilbert geometry

**Metric identity.** Normalize $\sum_j p_j=1$ on a fixed positive support and set $\psi_j=\sqrt{p_j}\exp(i\phi_j)$. Subtracting the squared projection on the ray from the ambient squared norm gives

$$
ds_{\rm FS}^2=\frac14\sum_j\frac{dp_j^2}{p_j}
+\sum_j p_j\,d\phi_j^2-\left(\sum_j p_j\,d\phi_j\right)^2 .
$$

A common phase change contributes zero. Replacing all phases by their negatives leaves real-part measurements unchanged. A claimed benefit from phase must specify an observable, a real-valued control of comparable capacity and the cost of reading both.

## Spectral dynamics

**An explicit switching example.** Let $a=1/\sqrt{2}$ and take the two maps

$$
A=\begin{pmatrix}a&1\\0&a\end{pmatrix},
\qquad B=A^\top .
$$

Each has spectral radius $a<1$. Yet the Rayleigh quotient of $BA=A^\top A$ on the second coordinate is $1+a^2=3/2$. Repeating the pair amplifies a direction exponentially. This example illustrates the distinction between fixed and switched dynamics.

Multiplying a complex buffer by $r\exp(i\omega)$ is a rotation followed by scaling on two real coordinates. The relevant comparisons include both single-buffer momentum and the equivalent two-channel implementation, with their respective memory and computation costs.

## Feedback

**Feasibility test.** On a graph with positive edge weights and target phase differences defined modulo $2\pi$, orient each edge and negate the difference on reversal. A vertex phase assignment makes the target differences telescope to zero on every cycle. Conversely, integrate the target differences along a spanning tree in each connected component. The cycle condition then enforces every omitted edge.

A feasible phase assignment need not optimize future loss. The project tests feedback against a schedule chosen before training, charging for observation and switching. The paired trials reported so far have not established a consistent advantage.

## Identification

**Scope of the reported hand proof.** Each probe chooses a gradient on a fresh copy of the same scalar Adam state and reads the next weight exactly. The reported worst-case minimum is two adaptive probes for a known clock and three for a finite set of at least two clock candidates. Real training generally changes the queried state. The original assumptions and the full argument are associated with the [research archive](REPRODUCIBILITY.md#archive).

## Backward responses

**Finite experiment.** With an output already available, two possible inputs can share a label if they induce the same backward response for every allowed upstream gradient. The maximum class count per observed output determines a fixed-width side label. In the tested BF16 GELU implementation, 182 distinguishable responses in the largest group require eight additional bits. The joint requirement without the retained output was 16 bits. These counts depend on the implementation and its rounding sequence.

## Exact coding

**Capacity calculation.** For the reported count of $M=142{,}800{,}896$ possible finite FP32 words after one round-to-nearest-even sum of two widened finite BF16 operands, five independent results admit $M^5$ combinations. The shortest fixed binary block requires $\lceil\log_2 M^5\rceil=136$ bits. A rank in base $M$ attains the bound abstractly. The [public arithmetic check](REPRODUCIBILITY.md#public-checks) verifies the length given the count. Enumeration of the count, efficient decoding, peak allocation and training speed are distinct questions.

## Research tracks

| Question | Related tracks | Test |
|---|---|---|
| 01 · Conjugacy | A1, A2 | Compare full transport with a one-time intervention. |
| 02 · Information | D1, A1, A0 | Fix the observation, horizon, tolerance and required action. |
| 03 · Operators | A2, B2, D1 | Bound history truncation and finite-step errors separately. |
| 04 · Amplitudes | A3, C1 | Identify the observable after removing gauge freedom. |
| 05 · Momentum | B1, B2 | Check the spectrum and finite-time amplification. |
| 06 · Feedback | C1, C2, A0 | Compare policies after charging for observation and switching. |

[Research contact](mailto:research@pcag-lab.org) · [Measurement guide](REPRODUCIBILITY.md)
