# Mathematical notes

[PCAG](README.md) · [中文](README.zh.md) · [Experiments and reproducibility](REPRODUCIBILITY.md)

The six questions concern a single decision. Given the current network and an observation of its optimizer, which update should we pay for? The identities and examples below show what can and cannot be inferred before measuring a training run. The research conjectures are stated separately on the [project page](README.md#research-framework).

[AdamW memory staircase](#adamw-memory-staircase) · [Feedback and future gradients](#when-gradients-depend-on-the-model) · [Transient amplification](#spectral-dynamics) · [All six research tracks](#research-tracks)

## Conjugacy

**Conditional calculation.** Write the reference parameter as $\theta=B u$ with fixed invertible $B$. The chain rule gives $g_u=B^\top g_\theta$. For a momentum buffer that accumulates gradients with scalar coefficients, initialize $m_u=B^\top m_\theta$ and use the same data, step sizes and history coefficients. The buffer relation persists by induction. If the reference update is $-\eta P_\theta m_\theta$, use

$$
P_u = B^{-1}P_\theta B^{-\top},
\qquad B(-\eta P_u m_u)=-\eta P_\theta m_\theta .
$$

This calculation identifies a mechanism for transporting a complete update. Transporting only the gradient buffer while retaining an identity preconditioner would introduce $BB^\top$ in the reference update. A general rescaling changes that factor.

For a positive scalar $c$, the identity $\mathrm{ReLU}(cz)=c\,\mathrm{ReLU}(z)$ gives a second distinction. Scaling the incoming affine map by $c$ and the outgoing weights by $1/c$ preserves the current network function. [The rescaling experiment](REPRODUCIBILITY.md#exploration) asks what happens when subsequent updates can differ.

**Which rescaling should be chosen?** In a construction with seven binary paths and 128 equivalent representations, an observer sends one message that selects a positive rescaling before one gradient step. The receiver cannot inspect the original weights. Under worst-case squared error, four bits achieve the same optimum as five. Six bits are necessary and sufficient to improve it strictly. A related ReLU construction shows that changing the loss from squared error to binary cross-entropy can change the message length even at fixed width and starting function.

A public invertible change of coordinates preserves the unrestricted minimum message count when error is measured in the original coordinates. One can undo the change before encoding and after decoding. A prescribed storage format can behave differently. In a nine-field example, optimizing a common quantization step and integer scales reduced the sufficient allocation from 78 to 42 bits. A 36-bit allocation based on range balancing alone exceeded the allowed error.

### Shared information and tensor geometry

**A finite example.** How much can two readers share? For each of three channels take two binary inputs x and y. One reader wants a scale label h. The other wants a momentum readout j = x + y. Compare retaining the scale, h = x, with resetting it when y = 1, h = x(1 − y). Each rule gives four distinct pairs per channel and hence 64 possible joint histories.

For either rule, the tensor that records the history and its two labels has the same three matrix flattening ranks, 64, 8 and 27. Fix binary fields with p shared bits and b and c private bits for the scale and momentum readers. Following the unit equilateral cost model in [Arithmetic Tensor Geometry](https://github.com/openai/math/blob/main/preprints/Arithmetic-tensor-geometry-December-11-2026/build/main.tex#L219-L269), charge 1.5p + b + c. Consider exact deterministic decoding.

| Scale rule | Optimal cost | One layout (p, b, c) |
|---|---:|---|
| Retain | 7.5 | (3, 0, 3) |
| Reset | 8 | (0, 3, 5) |

**Counting proof.** A shared message selects a rectangle with at most 2<sup>b</sup> scale triples and 2<sup>c</sup> momentum triples. Counting rows, columns and pairs gives p + b ≥ 3, p + c ≥ 5 and p + b + c ≥ 6. The only layouts below cost 8 are (1, 2, 4), (2, 1, 3), (3, 0, 3) and (3, 1, 2).

- Retaining the scale lets the sender share the three scale bits and send the three y bits privately. To beat 7.5 requires (2, 1, 3). Each of the eight scale triples must then belong to exactly one rectangle. Two distinct scale triples together allow at least 12 momentum triples, exceeding the eight available in that rectangle.
- Under reset, the all-zero scale triple allows every one of the 27 momentum triples. The first three layouts place each scale triple in just one rectangle with at most 16 columns. The last layout has exactly 64 pair slots, so every rectangle has to be full. Yet the all-zero momentum triple allows only one scale triple, too few to fill its two rows. Sending each label privately achieves cost 8.

Thus the joint support matters even when all three ranks agree. The cost is a weighted count of fields. Device memory traffic and elapsed time require separate measurements.

## State and observation

**Lower-bound principle.** If two histories yield the same observation and require different unique actions, a deterministic controller using only that observation must fail on at least one. A binary distinction suffices for a specified pair. For prediction with tolerance $\tau$, any two continuations whose readouts differ by more than $2\tau$ at the same prefix require distinct messages by the triangle inequality. A decision rule can group some histories whose precise readouts differ.

**Adam example.** Take zero initial moments, decay coefficients strictly between zero and one and two freely chosen gradients. Set $g_2=-\beta_1 g_1$. Then

$$
m_2=0,\qquad v_2=(1-\beta_2)(\beta_2+\beta_1^2)g_1^{\odot 2}.
$$

On the positive orthant of dimension $d$, the second moment determines $g_1$. A continuous code that allows exact recovery given $m_2$ must therefore be injective on this open set. Invariance of domain rules out fewer than $d$ continuous coordinates, by padding a shorter code with zeros. This argument does not apply to arbitrary discrete codes or to gradients constrained to a particular dataset.

The four-step binary-target study asks a different question about finite messages for decisions versus readouts. Extending its separation to longer horizons is open. The E1 unit-circle line within D1 studies how histories become distinguishable through successive observations. Pair-dependent observability alone gives no uniform finite-precision guarantee.

## AdamW memory staircase

**Conditional result · hand proof with interval checks.** How many bits of the past must cross a checkpoint if two future gradients are still unknown? For the family below, halving the permitted error from 10⁻⁶ to 5 × 10⁻⁷ raises the minimum from 27 to 29 bits. Halving it again costs two more bits.

### Observation model

Use real scalar [Adam](https://arxiv.org/abs/1412.6980) with [decoupled weight decay](https://arxiv.org/abs/1711.05101), standard bias corrections, zero initial weight and zero moments. The moment coefficients are 0.9 and 0.95. The step size is 0.003, decay is 0.01 and ε is 10⁻⁸ outside the square root of the bias-corrected second moment.

- The first three gradients can be any finite real numbers that return the weight to zero and leave √v₃ ≤ 4 − 2<sup>−29</sup>. Here v₃ is the uncorrected second moment. The decoder knows these constraints and the clock.
- An encoder sees the history and sends one deterministic fixed-length message before seeing the next two gradients. No further history or refresh is available.
- For every common pair of external gradients, the decoder receives those gradients and predicts both future weights. Each absolute error must be at most τ, uniformly over histories and continuations.

Let N(τ) be the fewest distinct messages and b(τ) the least number of bits. Thus b(τ) is the smallest integer b for which 2<sup>b</sup> ≥ N(τ).

### From histories to bits

**Lower bound.** Two histories cannot share a message if some common continuation separates their weights by more than 2τ at either step. Write w = √v₃ and q = m₃ / w, using q = 0 at w = 0. On ten bands of w, a reachability argument first checks which directions q actually permit a return to zero. Staggering directions on neighboring rows then gives a set of pairwise distinguishable histories.

**Upper bound.** A derivative bound controls the change in both predictions over a cell in direction and shifted log scale. A covering grid assigns a single representative to each cell. Its index includes the sign, band and grid location. The decoder can use that representative regardless of the future gradients.

| Tolerance | Necessary messages at the looser endpoint | Sufficient messages at the tighter endpoint |
|---|---:|---:|
| 0.99 × 10⁻⁶ to 1.01 × 10⁻⁶ | 67,526,862 | 132,550,538 |
| Both endpoints divided by any real n ≥ 1 | 67,459,923 n² | 133,622,096 n² |

At the first tolerance band, 2²⁶ = 67,108,864 messages are insufficient and 2²⁷ = 134,217,728 suffice. For any integer k ≥ 0, take n = 2<sup>k/2</sup>. Both message bounds then scale by 2<sup>k</sup>. Monotonicity gives the following exact bit counts.

**If τ lies within 1% of 10⁻⁶ × 2<sup>−k/2</sup>, then b(τ) = 27 + k.** Elsewhere in 0 < τ ≤ 1.01 × 10⁻⁶ the bit bounds differ by at most one. The exact message counts and all transition points remain open.

Outward-rounded interval checks at two precisions agreed on the finite counts. The [public calculation](REPRODUCIBILITY.md#public-checks) verifies the bit implications given those counts. Rebuilding the packing and cover requires the research records. The full proof has not been formalized in Lean.

### When gradients depend on the model

The common-gradient assumption matters. On a quadratic loss, a weight difference below 3.47 × 10⁻⁸ after one update can grow past 0.0015 after the next when each trajectory evaluates its own gradient. A bound for prescribed inputs does not certify the feedback loop.

Two other models illustrate how the answer changes.

- **Bounded logistic feedback.** In a separate hard-label logistic regression family, bounded features and a positive lower bound on the second moment permit a closed-loop analysis. With 1,024 coordinates, a single message and 64 updates at tolerance 10⁻⁶, the joint lower and upper bounds are 19,316 and 54,774 bits.
- **Finite precision.** A specified FP32 operation order admits a finite product family with 65,536 distinguishable histories per coordinate. Two-step prediction over that family at tolerance 10⁻⁸ takes exactly 16,384 bits for 1,024 coordinates. Changing input precision to BF16 invalidates most of the original witnesses.

The [MLP training study](REPRODUCIBILITY.md#dense-mlp) stores 15 bits of direction and 17 of scale per coordinate and refreshes both after every update. The direction and scale representation has precedent in [ReAdam, section 3.2](https://arxiv.org/pdf/2612.29311#page=4). The 27-bit result concerns a different task. It excludes the cost of lookup tables, the current weight and repeated encoding.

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

**Quantizing probabilities.** In a 255 × 8,192 FP32 cross-entropy snapshot, a row-scaled eight-bit code for √p lowered the absolute Frobenius error in the weight gradient from 1.64 × 10⁻⁴ to 3.98 × 10⁻⁵ compared with coding p directly. With BF16, the same change increased the error from 8.87 × 10⁻⁶ to 1.77 × 10⁻⁵. The result depends on the representation and concerns a single backward pass. The square-root map here uses no phase information.

## Spectral dynamics

**An explicit switching example.** Let $a=1/\sqrt{2}$ and take the two maps

$$
A=\begin{pmatrix}a&1\\0&a\end{pmatrix},
\qquad B=A^\top .
$$

Each has spectral radius $a<1$. Yet the Rayleigh quotient of $BA=A^\top A$ on the second coordinate is $1+a^2=3/2$. Repeating the pair amplifies a direction exponentially. This example illustrates the distinction between fixed and switched dynamics.

Multiplying a complex buffer by $r\exp(i\omega)$ is a rotation followed by scaling on two real coordinates. The relevant comparisons include both single-buffer momentum and the equivalent two-channel implementation, with their respective memory and computation costs.

**Same spectrum, different memory.** Consider the matrix with rows (K, −K² − 1/4) and (1, −K). Its square is −I/4, so the eigenvalues are ±i/2 for every real K. Start at (a, 0) with −1 ≤ a ≤ 1 and observe the first coordinate after each of two steps. The observation pair is (Ka, −a/4).

At joint Euclidean error 1/8 the output segment has half-length √(K² + 1/16). A radius-1/8 ball covers at most 1/4 of length along it. Equally spaced centers attain the bound, so the minimum message count is the ceiling of 8√(K² + 1/16). For K = 0 this gives two messages, or one bit. For K = 16 it gives 129 messages, or eight bits. Observing just the last step takes one bit in both cases.

## Feedback

**Feasibility test.** On a graph with positive edge weights and target phase differences defined modulo $2\pi$, orient each edge and negate the difference on reversal. A vertex phase assignment makes the target differences telescope to zero on every cycle. Conversely, integrate the target differences along a spanning tree in each connected component. The cycle condition then enforces every omitted edge.

A feasible phase assignment need not optimize future loss. The project tests feedback against a schedule chosen before training, charging for observation and switching. The paired trials reported so far have not established a consistent advantage.

**Information has a deadline.** Take two vectors of 1,024 binary symbols each, with all pairs possible. The receiver will learn 513 symbols of the first vector at positions that can be any subset of that size. For exact recovery of both vectors, a fixed message needs 1,535 bits if the sender knows the positions in advance, 2,037 bits if only the receiver learns them in time and 2,048 bits if the symbols arrive too late. These counts exclude the cost of obtaining the symbols.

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
