# Does a checksum improve next-byte prediction on Frankenstein?

## Retry

Add `retry` to the optional outputs to give the model a final binary decision for each byte. This example turns it on for Triangle with float positions.

```sh
node forward-forward-goodness/benchmark.mjs 1 6000 triangle scalar retry
```

An output of 0 requests acceptance. A 1 repeats the same byte with the previous predictions and the retry number divided by three as extra inputs. The original context stays fixed. Only the accepted attempt updates recurrent memory and contributes to accuracy and MAE. After three retries the model accepts the last attempt.

During training, each 0 has a 10% chance of triggering a random retry. The simulator’s **Random retry chance** slider adjusts this probability live, from 0% for model decisions alone to 100% for three retries on every byte. A random retry uses the same byte and the same increasing costs as a model-requested retry. The training target still depends on whether the extra attempt improved the prediction enough to cover its cost.

Training compares two consecutive attempts using the sum of squared errors across the prediction outputs, including the Min and Max weights. The first, second and third retries cost 0.02, 0.04 and 0.06 respectively. Each layer learns the decision with weighted binary cross-entropy. An improvement adds weight to retrying. Any regression and the retry cost add weight to stopping. The model learns to request another attempt when its expected improvement exceeds the cost.

Training evaluates one alternative even after a stop to learn what the decision was worth. Only attempts actually taken count as retries. The benchmark uses a separate seeded random stream for the 10% training chance so chunk selection stays reproducible. It reports `trainingRandomRetries` and `trainingModelRetries` separately. Generation and held-out evaluation only run model-requested retries. The benchmark reports `retriedFraction` and `retriesPerByte` over the held-out text.

## Optional counts and shuffled positions

Use a comma-separated list of optional outputs. The first example enables T1 and T4. The second adds both estimates of the total number of ones and shuffles the float inputs.

```sh
node forward-forward-goodness/benchmark.mjs 1 6000 triangle onehot 1,4
node forward-forward-goodness/benchmark.mjs 1 6000 triangle scalar 1,4,min,max shuffle
```

The model predicts enabled transitions in order of increasing distance, followed by Min ones, Max ones and the selected mode’s outputs. Later outputs receive the earlier estimates as inputs. With just T1 and T4 selected, Triangle predicts T1 at item 0, T4 at item 1 and the whole-byte count at item 2.

Min and Max both target the fraction of ones in the byte being predicted. For `11010011`, both target 5/8. Each layer uses squared error for these two outputs. Min multiplies the error by four for underestimates. Max does the same for overestimates. The same weights apply when scoring candidate bytes. A correct prediction costs zero. The chart and `boundMAE` report ordinary, unweighted mean absolute error.

By default, item *i* of *n* uses one-hot column *i* or float input *i* / (*n* − 1). The optional `shuffle` argument permutes those inputs once per model, keeping output order fixed. The benchmark uses a separate random stream derived from the seed and reports the mapping in `positionOrder`. Use `"" shuffle` to shuffle without adding optional outputs.

Each T value is the fraction of bit positions that differ from the bit at the selected circular distance. Equivalently, count 0 → 1 transitions and divide by four. Each enabled distance adds a squared-error term to candidate scoring. The benchmark reports each transition’s normalized mean absolute error in `transitionMAE` separately from the base counts. The comparisons below leave the four options off.

The float results below for Square, Triangle and the mixed mode were measured with the earlier position inputs (0 through 6 divided by 8, then 1). New runs use evenly spaced inputs from 0 to 1. One-hot inputs are unchanged.

## Square and triangle

Both modes use eight normalized counts. Items 0–3 count ones in bits 0–7, 0–3, 0–1 and 4–5, divided by 8, 4, 2 and 2 respectively. The remaining items each predict the average of two bits. Bit 0 is the least significant bit.

| Mode | Item 4 | Item 5 | Item 6 | Item 7 | Unique encodings |
| --- | --- | --- | --- | --- | ---: |
| Square | 0 + 2 | 2 + 4 | 4 + 6 | 6 + 0 | 255 |
| Triangle (default) | 0 + 2 | 2 + 4 | 4 + 0 | 6 + 0 | 256 |

Each pass sees the model’s earlier count estimates. To handle noisy predictions, the decoder scores every byte by the negative sum of squared differences across the eight outputs. For bit accuracy it uses the nearest of all 256 bytes. For generation and exact-byte accuracy it ranks only the training alphabet. Tied candidates share credit equally. Square always gives `0x66` and `0x99` the same score because both encode as eight 0.5s.

| Float position | Data bits | All four high bits | Exact byte | Mean count error |
| --- | ---: | ---: | ---: | ---: |
| Square | 52.59% | 26.12% | 3.60% | 0.2335 |
| Triangle | 60.01% | 21.98% | 5.40% | 0.2361 |

These means use the same six seeds and test split as below. Square and triangle start with identical weights and see the same training chunks. The error averages all eight normalized counts. Both scored below the four-count, four-bit model on exact bytes.

## Four counts and four even bits

The mixed mode uses eight passes. Positions 0–3 predict the fraction of ones in bits 0–7, 0–3, 0–1 and 4–5. Positions 4–7 predict bits 0, 2, 4 and 6. Each pass receives earlier count predictions.

To recover the pair sums, multiply each count by its group size. Subtract the sum for bits 0–1 from the sum for bits 0–3 to recover the sum for bits 2–3. Subtract the sums for bits 0–3 and 4–5 from the whole byte’s sum to recover the sum for bits 6–7. Each odd bit is its pair sum minus the even bit. These operations reconstruct all 256 bytes exactly given perfect predictions. With model estimates, the decoder clips inferred probabilities to the range 0–1 before scoring candidates.

| Position input | Data bits | All four high bits | Exact byte | Mean count error |
| --- | ---: | ---: | ---: | ---: |
| Float | 75.33% | 56.31% | 13.68% | 0.2004 |
| One-hot | 77.70% | 59.83% | 16.29% | 0.2019 |

These are averages over six seeds on the same held-out split. Bit accuracy includes all four inferred bits. The error column averages absolute error over the four normalized counts. Earlier modes below measure a single whole-byte count.

## Single count followed by eight bits

The previous count-first model uses one scalar input equal to the item number divided by eight. Item 0 predicts the normalized count of the byte being generated. Items 1 through 8 use that prediction to estimate bits 0 through 7. The position and predicted count are separate inputs.

| Count-first model | Data bits | All four high bits | Exact byte | Count error |
| --- | ---: | ---: | ---: | ---: |
| Float position | 57.95% | 3.31% | 13.30% | 0.1345 |
| One-hot position | 78.89% | 60.90% | 22.49% | 0.1346 |

Float positions lowered exact-byte accuracy on every seed. The normalized count’s mean absolute error changed very little. Both encodings used the same initial byte, count, recurrent and second-layer weights and the same training chunks. The float model uses one position weight per first-layer unit, while the one-hot model uses nine.

| Float seed | Data bits | All four high bits | Exact byte | Count error |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 58.851% | 3.293% | 13.752% | 0.1337 |
| 2 | 57.481% | 3.342% | 12.976% | 0.1353 |
| 3 | 57.140% | 3.321% | 13.029% | 0.1340 |
| 4 | 59.426% | 3.284% | 13.006% | 0.1360 |
| 5 | 57.544% | 3.295% | 13.581% | 0.1332 |
| 6 | 57.276% | 3.300% | 13.448% | 0.1347 |

## Comparing output modes with one-hot positions

Plain 8-bit prediction had the highest mean accuracy on this split. Predicting a normalized count first gave lower average accuracy, with considerable variation across six seeds.

The count model predicts the number of ones in the **entire byte being generated**, divided by eight. It passes its own estimate to each of the eight bit predictions, from bit 0 to bit 7. The separate parity mode still uses the current byte’s low four bits and the next byte’s high four bits.

| Held-out accuracy | 8 bits | With parity | Count → 8 bits |
| --- | ---: | ---: | ---: |
| Individual data bits | 79.28% | 79.19% | 78.89% |
| All four high bits correct | 61.96% | 61.47% | 60.90% |
| Exact next byte | 23.69% | 23.28% | 22.49% |

Changes from plain 8-bit prediction are in percentage points, with paired 95% intervals in parentheses.

| Measure | Parity | Count → 8 bits |
| --- | ---: | ---: |
| Individual data bits | −0.09 (−0.33 to +0.15) | −0.39 (−0.93 to +0.14) |
| All four high bits correct | −0.49 (−1.40 to +0.41) | −1.07 (−2.09 to −0.05) |
| Exact next byte | −0.42 (−1.76 to +0.93) | −1.20 (−2.88 to +0.48) |

The count model’s mean absolute error was 0.135 on the normalized scale, equivalent to 1.08 on the 0–8 scale. The benchmark also tried subtracting the squared error between the predicted and candidate normalized counts from the byte’s log score. This additional penalty lowered exact-byte accuracy on every seed, from 22.49% to 22.20% on average. The simulator therefore uses the predicted count only as an input to the eight bit passes. This choice used the same held-out split and needs independent validation.

The model predicted parity correctly 66.80% of the time. Ignoring its parity score at byte selection gave 23.46% exact-byte accuracy. Including that score reduced accuracy by 0.18 percentage points on average (95% interval −0.44 to +0.08). The parity model took 58.9 seconds per training run versus 55.8 seconds for the original, about 5.7% longer with six pairs running concurrently.

## Results by seed

### Plain 8 bits and parity (8+1)

All values are percentages. The last column uses the checksum-trained model and ranks candidates using only the eight data scores.

| Seed | Data bits, 8 | Data bits, 8+1 | High four, 8 | High four, 8+1 | Byte, 8 | Byte, 8+1 | Checksum | Byte, 8+1 ignoring parity |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 79.166 | 79.375 | 61.613 | 61.926 | 24.191 | 22.665 | 66.607 | 22.838 |
| 2 | 79.375 | 79.115 | 61.723 | 60.942 | 22.960 | 23.687 | 66.713 | 23.614 |
| 3 | 79.166 | 79.209 | 61.889 | 62.134 | 22.992 | 24.072 | 67.360 | 24.219 |
| 4 | 79.509 | 79.080 | 63.071 | 61.087 | 23.843 | 23.701 | 67.367 | 24.301 |
| 5 | 79.341 | 79.365 | 62.522 | 62.433 | 24.491 | 24.112 | 67.554 | 24.065 |
| 6 | 79.113 | 78.979 | 60.963 | 60.300 | 23.684 | 21.424 | 65.212 | 21.707 |

### Normalized count first

Accuracy columns are percentages. The final column gives mean absolute error on the 0–1 scale.

| Seed | Data bits | High four | Byte with extra penalty | Byte as generated | Count error |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 79.266 | 61.139 | 22.791 | 23.100 | 0.1347 |
| 2 | 78.753 | 60.510 | 21.721 | 21.957 | 0.1349 |
| 3 | 79.260 | 62.017 | 24.439 | 24.722 | 0.1340 |
| 4 | 78.252 | 60.300 | 20.478 | 20.889 | 0.1367 |
| 5 | 78.930 | 61.435 | 22.301 | 22.513 | 0.1347 |
| 6 | 78.850 | 59.970 | 21.457 | 21.775 | 0.1328 |

## Method

The [benchmark](benchmark.mjs) uses the model and optimizer from [the page](index.html) for all six modes. The original 8-bit and parity results came from `a3e820d`. Repeating seed 1 after adding normalized count reproduced both sets of accuracy scores exactly. The benchmark reads the bundled Frankenstein text from Letter 1 through the end of the novel, excluding Gutenberg boilerplate. The first 385,653 bytes are training data. The remaining 42,789 bytes provide 42,788 consecutive next-byte predictions. All test bytes occur in the training alphabet.

Each seed gives the models the same initial weights for shared inputs and the same 6,000 random 64-byte chunks, or 378,000 training predictions with replacement. With one-hot positions, each checksum model gets one additional random position column. The count model also gets one scalar input with independent initial weights. Each model calibrates its own threshold. All use Muon at 0.01, two layers of 64 units, 20 recurrent units per layer, and memory α of 0.3.

For normalized count, each layer uses binary cross-entropy with the fractional target. The prediction is the sigmoid of the mean layer logit. The eight data passes use this prediction during both training and generation. They treat the prediction as a fixed input when computing gradients. The actual count is only a training label or evaluation reference.

During evaluation, weights stay fixed. The model starts with zero memory and reads the actual held-out bytes in order, carrying memory across the test text. Data-bit accuracy counts the eight thresholded predictions per byte. High-four accuracy requires all four high bits to be correct together. Exact-byte accuracy uses the highest-scoring candidate in the training alphabet. The extra scoring comparisons change only the ranking rule.

The 95% intervals use paired differences across the six seeds and a Student t multiplier of 2.571. They measure variation from training on this split. Other texts or training budgets may give different results.

To repeat with Node.js 22.17.0, run this from the repository root.

```sh
for seed in 1 2 3 4 5 6
do
  node forward-forward-goodness/benchmark.mjs "$seed" 6000 count scalar
  node forward-forward-goodness/benchmark.mjs "$seed" 6000 tree scalar
  node forward-forward-goodness/benchmark.mjs "$seed" 6000 square scalar
  node forward-forward-goodness/benchmark.mjs "$seed" 6000 triangle scalar
  for mode in none parity count tree
  do
    node forward-forward-goodness/benchmark.mjs "$seed" 6000 "$mode" onehot
  done
done
```

Each output line gives one model’s scores as fractions. Training time excludes evaluation and varies with machine load.
