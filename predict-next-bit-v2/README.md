# Predict Next Bit v2

Train a Transformer, a Looped Transformer, a Forward-Forward network and a next-concept model (NCM) on the same text. Compare predicting eight individual bits with predicting four counts and four bits. Watch how the models’ continuations of a shared prompt change as they learn.

Rust handles training and sampling. The page runs the compiled WebAssembly in a separate browser worker for each model. The browser handles the controls and live display. Your files stay on your machine.

Use [Predict Next Bit v1 (Forward-Forward Goodness)](../predict-next-bit-v1/) as the reference when investigating differences. Predict Next Bit keeps sequential bit prediction for all four architectures. The reference predicts multiple outputs from a shared previous byte. The Rust tests check candidate scores against its **8 bits** and **4 counts + 4 bits** modes at revision `68b5db0`. The reference’s Triangle mode, whole-byte retries and Muon optimizer are separate experiments.

## Run on localhost

From the repository root (`vibe-coding-lab`), run the following command with Python 3.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [Predict Next Bit v2](http://localhost:8000/predict-next-bit-v2/). Press **Ctrl+C** in the terminal to stop the server. If port 8000 is busy, change it in both the command and URL.

You can also open [index.html](index.html) directly in a modern browser. It includes the compiled engine, Frankenstein and the starting weights. No build step is required.

## First run

1. Transformer, Looped Transformer and NCM start paused with built-in weights. Click **Generate** to compare continuations of your prompt. **Live samples** uses a fixed sampling seed so you can see the effect of training. **Generate** changes that seed.
2. Start with **Frankenstein** or open **Training data** to choose your own files. On localhost you can also choose **Use Shakespeare**. When opening the HTML directly, pick [shakespeare.txt](train/shakespeare.txt) using the file picker.
3. Check **Forward-Forward** under **Architectures** to add a fourth model with fresh weights. Under **Learning rates**, check the models you want to train and click **Resume**. Use **Start from scratch** only when you want to discard all current weights and begin a new run.
4. Edit a model's value under **Learning rates** at the top of any tab. Press **Enter** or leave the field to apply the new rate. You can do this while training or paused.

**Three variants** is on by default. All three continuations start at the end of **Prompt**, wherever the cursor is. A starts with the highest scoring byte, B with the second and C with the third. Each row then takes the best byte at every step given its own previous choices. The first generated character is highlighted. Hover over the row letter for the exact first byte in hexadecimal.

Turn off **Three variants** to generate one sample at the selected temperature. At temperature zero the highest scoring byte wins with **Use training alphabet** enabled. Turn the alphabet off for direct bit sampling.

Edit **Prompt** to update all continuations as you type, even with **Live samples** off. Press **Enter** to refresh immediately without adding a character. The monospaced field marks each space with a dot (`·`), tabs with `⇥` and zero-width spaces with a red dot below the text. These marks are for display only. Leading, repeated and trailing spaces all reach the models unchanged.

Regular spaces appear normally in **Generated text**. Each newline appears inline as a single `↵` in the regular text color, including Windows line endings. Red symbols reveal tabs (`⇥`) and other invisible characters. Hover over a symbol to see its Unicode code point. A red `�` can also indicate invalid UTF-8. These markers appear only in the displayed continuation. The model still receives the original bytes.

Bit accuracy and loss cover the most recent training interval. Loss is measured in nats per directly predicted bit. Lower mean absolute error (MAE) means more accurate count predictions. These are training metrics. A high bit accuracy can still produce garbled text.

Hover over a control or focus it with the keyboard for help. Press **Escape** to dismiss the tooltip. Hovering over a locked setting tells you whether **Pause** or **Start from scratch** unlocks it. The extra prediction checkboxes also show the latest report for each model, even on the **Generated text** tab.

## Inspect a training run

Open **History** next to **KPIs** at any point in a run. The chart records every selected model even when another tab is open. The horizontal axis measures active training time, excluding pauses. A model added mid-run starts its line when it joins. A gap marks a period when that model sat out while others trained. Models can process different numbers of bytes in the same time.

* **Metric** includes bit accuracy, direct loss and the enabled extra predictions, penalties and retries. Hover, touch or focus the chart and use the arrow keys to inspect earlier scores. **Home** and **End** jump to the beginning and latest values.
* **Time range** defaults to **Full run**. Zoom in on the last minute, 5 minutes, 30 minutes or hour.
* **Smoothing** averages scores over a trailing interval, weighted by the number of bits scored for bit metrics and complete bytes for count metrics. **Auto** uses about one thirtieth of the visible duration with a minimum of two seconds. Pick a fixed interval or turn smoothing off. As a run grows, the page combines adjacent older reports by summing their raw counts. Recent reports retain finer detail.

**Is the model improving?** compares three intervals on the current text. Within the selected period, **Start** covers the first 20%, **Previous** covers 60–80% and **Latest** covers 80–100%. The table compares Latest with Start and Previous independently of chart smoothing. A lower loss or higher accuracy counts as better. Percentage changes use percentage points. Retry counts and directional rates have no preferred direction. A change describes the measured difference, without a significance test.

Switching text leaves earlier lines in History and starts a fresh comparison. The chart marks the change and keeps smoothing separate for each text. Pause and resume preserve the run. Reset and reload clear the recorded data. These are training scores. Check **Generated text** for changes in sample quality.

### Compare weights

Click **Snapshot** while training or paused to capture every loaded model, including models with training turned off. Each worker finishes its current batch. A green vertical line in **History** marks the latest active training time among those captures. Snapshots taken during the same pause share a line. Click a numbered time above the chart to compare that snapshot with **Now**.

On **Weights**, select a model and optionally a parameter group. By default, the grid follows the saved weight order from left to right, then top to bottom. Hover, tap or use the arrow keys to see the zero-based file and group indices and the full weight values. **Columns** changes how the grid wraps. Choose fewer columns to enlarge the cells.

* Leave **Compare from** at **No comparison** to inspect the values in **Show**. **Now** refreshes with training reports.
* Choose a snapshot in **Compare from** to subtract it from **Show**. Choose a second snapshot in **Show** to freeze both sides. The tooltip shows both values and their signed difference. Comparisons require the same model in both states. A newly added model has no earlier weights.
* **Sort weights** orders the displayed cells from the largest decrease through unchanged weights to the largest increase. With **No comparison**, it sorts by raw value. **Now** re-sorts on each update, so the weight under the pointer can change. Tooltips keep the original parameter indices. Click **Original order** to restore the layout. Sorting only affects the display.
* In **Signed values**, blue cells are negative, orange cells positive and neutral cells zero. Color intensity follows the square root of the magnitude relative to the largest absolute value in the displayed group. The scale updates with the selection.
* With a snapshot selected under **Compare from**, choose **Visualization → Absolute difference** to rank changes within the selected model or group. Ranks 1–10 are dark blue, 11–100 medium blue and 101–1,000 light blue. Remaining and unchanged weights are white. Ties follow the original parameter order. Hover to see the absolute difference and rank, or use **Sort weights** to put the largest changes first.

Snapshots are in-memory copies of the weights for inspection. Use the × beside a snapshot to free it or **Save weights** to download the current models. Snapshots survive training text changes and pauses. Reset, Start from scratch, loading weights, switching precision and reloading the page clear them along with training history.

### Which weights keep changing?

Choose **Weights → Visualization → Update frequency**. Each model ranks nonzero absolute weight changes from step 0 to 100, 100 to 200 and so on, even with another tab open. It counts appearances in two bands, ranks 1–100 and 101–1,000. Ties follow file order. Each interval compares its two endpoints. Changes that cancel out within the interval can go undetected. A high rank measures movement and says nothing on its own about how much the weight improves predictions.

By default the heatmap covers the run so far. Use **Compare from** and **Show** to narrow the range. Each endpoint rounds down to the last completed 100 steps. Filtering a parameter group keeps the model-wide ranking. **Distinct** counts weights that made the top 100 at least once and **repeated** counts those that did so at least twice.

* **Primary only** shows every weight that reached the top 100 at least once in the selected range.
* **Secondary only** shows weights that reached ranks 101–1,000 in at least two intervals and never made the top 100 in that range. A weight can move from secondary to primary as you extend the range.
* **Primary + secondary** shows primary weights in blue, secondary weights in yellow and everything else in white. **Sort weights** puts primary weights first, then secondary weights, most frequent first within each group.

The single views use shades of blue for primary and yellow for secondary. The darkest shade means the weight reached its band in at least 50% of intervals, the middle shade from 10% up to 50% and the lightest shade below 10%. Weights outside the selected group stay white. Hover for exact counts or use **Sort weights** to see the most frequent first.

### Alternate primary and secondary training

Train with **All weights** to collect several 100-step intervals, then pause. Under **Weights → Update frequency**, choose the model, set **Parameter group** to **All weights** and choose the snapshot range that should define the groups. **Training mode** applies to this model in all three views.

* **All weights** allows normal training.
* **Primary only · top 1%** updates the weights that appeared most often in the top 100.
* **Alternate A / B · 1% each** starts with the same primary group A. B contains the most frequent secondary weights, excluding every weight that reached the top 100 in the chosen range. The default cycle is one optimizer step on A, one on B, then back to A. Each step samples a fresh training chunk with the current weights. Choose 10 or 100 **Steps per phase** to alternate in longer blocks.

Each group must fill 1% of the model, rounded to the nearest weight. The built-in Looped Transformer needs 293 distinct weights in each group. Ties use file order. If a group is too small, try a different snapshot range or collect more intervals. Check the model under **Learning rates** and click **Resume**.

The groups stay fixed as the heatmap changes. Hover to check a weight’s training assignment. The phase indicator shows the next step after the latest training report. Pause and resume preserve the cycle. Changing the phase length restarts at A with the same groups. To select new groups, switch to **All weights**, then choose the range and training mode again. Other models keep their own settings.

To check the lock, take snapshots within one phase and inspect **Absolute difference**. To test whether alternating helps, compare held-out accuracy against primary-only training from the same starting weights, with the same data, learning rate and total step count.

Only the active group participates in gradient clipping, Adam updates and decay. The other weights and their optimizer moments stay fixed while the shared step counter advances. Frequency tracking continues, so subsequent intervals reflect the restriction. Activity counts, selections and the phase last for the current run and are omitted from saved weight files.

## Exact next-byte accuracy

Each model card shows **Held-out next-byte accuracy** next to its training scores. Click the percentage to see the number of exact matches, the number of test positions and the training step in **KPIs**. A one-bit mistake makes the whole byte incorrect. This measures a single prediction given the correct preceding text. Generating a longer passage also tests how well the model handles its own mistakes.

The page reserves the last 10% of each file or book, rounded down to whole bytes. Files shorter than 20 bytes go entirely to training. Each split stays fixed when other files are added or removed. **Training data** shows the byte totals. A loaded model may already have seen the text during earlier training. For a fresh evaluation, use new text or start from scratch with no duplicate passages across the split.

All models predict the same **up to 64 evenly spaced targets** from the reserved portions. Each prompt stays within its file and uses the preceding 16 bytes, limited to half the reserved portion for short files and to the model's chunk size. Each prediction starts with a fresh context. The sampler uses the training alphabet, temperature zero, sampled draft bits and no noise. It compares raw bytes before UTF-8 decoding. Changing the generation controls leaves this test unchanged.

A separate worker scores a copy of the weights after loading weights or changing data, about every 30 seconds during training and when training pauses. The score is independent of the training report window. Each match out of 64 changes the score by about 1.6 percentage points, so small differences deserve caution.

## Repetition in generated text

Each model card measures the generated bytes after the prompt, separately for A, B and C. **Bytes before repetition** counts how many bytes precede the first cycle of a repeating ending. **Repetition period** is the length of its shortest cycle in bytes. For example, in `dish have have have have have`, the first 4 bytes spell `dish` and the 5-byte cycle includes the space before `have`.

The ending must contain at least three complete cycles and cover at least 24 bytes (the whole sample for 16-byte output). A partial cycle at the end counts toward the length. An earlier repeat that the model escaped does not count. A dash means no loop was detected in that variant. A longer sample can reveal a loop that a shorter one missed.

Choose **KPIs → Test repetition** to generate 64 bytes from each of the same held-out prompts used for next-byte accuracy. The test uses a copy of each model at the listed step and always takes the best byte from the training alphabet, with no noise. You can keep training during the test. Run it again to compare newer weights. Check **Samples with loops** alongside the averages, which include only samples with a detected loop. A long period can still be a repeated nonsense phrase.

## Compare training KPIs

Open **KPIs** next to **Generated text** while training or paused. Switching tabs keeps the current models running or paused. The tables highlight the best value for each metric once all selected models have reported. Accuracy favors higher values. Direct loss, penalties and mean absolute errors favor lower values. Retries are descriptive and have no winner.

The default window combines up to ten recent reports per model. Choose **Latest report** or **Since text change** to inspect a different interval. Each column gives its actual sample size in bytes. Short reports, including the last one before pausing, contribute in proportion to the data processed. A change of training text starts a new KPI window and trend history. The model weights and lifetime progress counters carry over.

The **Recent trend** chart plots individual reports, with the most recent on the right. Pick a metric to compare the last 60 reports from each model. Workers run independently, so the models can have seen different amounts of data. These are training measurements. Earlier correct targets can make a later prediction easier, especially with Float stream enabled. Use held-out prompts to assess generation quality.

### Extra predictions

Enable any of **T1–T4**, **Min T1**, **Max T1**, **Ones**, **Min ones**, **Max ones**, **Balance**, **Min balance** or **Max balance** in the sidebar. The **Extra predictions** table on the **KPIs** tab compares each enabled count separately. It also includes all four counts in split mode. Select a measure above the table or track a single output in **Recent trend**.

* **Rounded count accuracy** measures how often the nearest valid count matches the target. Circular transition counts round to the nearest even number, and other counts round to the nearest integer. Halfway values round up.
* **Error in count units** gives the mean absolute error before rounding, in transitions for T1–T4 and their bounds, units of A − B for balance, and set bits for other counts.
* **Normalized MAE** measures the same error on the 0–1 scale. One transition unit represents 0.125. Consecutive valid transition counts differ by two, or 0.25. One missed set bit in the whole byte is an error of 0.125.
* **Rounded too low** and **Rounded too high** show the share of predictions on each side of the target after rounding. Together with rounded accuracy they sum to 100% before display rounding. These directional shares have no winner.

For example, if T1 has a target of 4 transitions and the model predicts 0.56, its estimate is 4.48 transitions. That counts as a rounded hit with an absolute error of 0.48 transitions, or 0.06 normalized. Rounding only affects reporting. **Retry** has separate model and random retry counts per 100 direct bits.

### Prediction intervals

Enable both Min and Max for T1, ones or balance to see that pair in **KPIs → Prediction intervals**, **Recent trend** and **History**. The base prediction can be off. Each complete training byte contributes one pair of unrounded estimates, even when execution order is shuffled.

* **Width** averages the absolute difference between the estimates in transitions, set bits or units of A − B. Smaller values mean the endpoints are closer together.
* **Coverage** is the percentage of targets between the two estimates, including either endpoint. Larger values mean the interval contains the true count more often.

For example, if Min ones predicts 4.6 and Max ones predicts 3.2, the width is 1.4 bits. A byte with four set bits is covered. A byte with three is outside the interval. Compare widths at similar coverage, since two identical predictions have zero width even when both are wrong.

### Nibble balance

The three **Balance**, **Min balance** and **Max balance** checkboxes each add a separate prediction. For a byte written in binary, A counts the ones in the left nibble (bits 7–4) and B counts the ones in the right nibble (bits 3–0). The nibble labels stay fixed when execution order is shuffled.

The signed balance is `A − B`, from −4 to +4. The model predicts `(A − B + 4) / 8`. A value above 0.5 means more ones on the left. To recover the signed difference, multiply the prediction by 8 and subtract 4.

| Byte | A | B | Balance | Normalized target |
| --- | ---: | ---: | ---: | ---: |
| `00001111` | 0 | 4 | −4 | 0 |
| `01000001` | 1 | 1 | 0 | 0.5 |
| `11010011` | 3 | 2 | +1 | 0.625 |
| `11110000` | 4 | 0 | +4 | 1 |

### Min and Max for T1, ones and balance

Enable any combination of the six bounds under **Extra predictions** before training. Each gets its own position, unrounded penalty panel and trend metrics.

* **Min T1** and **Max T1** count adjacent changes in both directions (0 → 1 and 1 → 0), including the wrap from bit 7 to bit 0. Both use the same target as **T1** (0, 2, 4, 6 or 8 changes divided by 8). They work with T1 on or off.
* **Min ones** and **Max ones** predict the number of ones (0–8 divided by 8).
* **Min balance** and **Max balance** use the same normalized difference as **Balance**. Either bound can run alone. For a true difference of +1, predicting a tie is an underestimate. It costs 0.0625 for Min balance and 0.015625 for Max balance.

The direction of the miss determines the weight on squared error. The two estimates are independent and can cross.

| Direction | Min weight | Max weight |
| --- | ---: | ---: |
| Undershoot | 4× | 1× |
| Exact | Zero penalty | Zero penalty |
| Overshoot | 1× | 4× |

The bar shows the share of predictions below, exactly on and above the target. Orange marks the 4× penalty, blue the 1× penalty and light gray an exact match. **Miss** averages the absolute distance among misses in that direction only, in transitions for T1, bits for ones and units of A − B for balance. A dash means there were none.

For every prediction, square the difference between the normalized prediction and the normalized target, then multiply by the weight. Each **Penalty** column entry sums these values for that direction and divides by all bytes in the window. The two entries add up to the mean penalty before rounding. Forward-Forward reports the emitted prediction, while its internal layers train on their own goodness scores.

For example, `00000101` has four transitions, two in each direction. A Min T1 estimate of two costs `4 × (2/8)² = 0.25`, while an estimate of six costs `1 × (2/8)² = 0.0625`. Max T1 reverses those costs. An estimate of four costs zero for either bound.

If the byte contains five ones, a Min ones estimate of four costs `4 × (1/8)² = 0.0625`. An estimate of six costs `1 × (1/8)² = 0.015625`. A few large misses can outweigh many smaller ones. Select the corresponding undershoot or overshoot rate and penalty in **Recent trend** to inspect this over time.

## Prediction mode

Choose **4 counts + 4 bits** under **Architectures** to try the split mode on all selected models. The default **8 bits** mode predicts bits 0 through 7 individually. Bit 0 is the least significant bit.

With extra predictions off, the initial split settings give the following output order. The example uses `11010011`.

| Position | Output | Example target |
| ---: | --- | ---: |
| 0 | Ones in bits 0–7 divided by 8 | 5/8 |
| 1 | Ones in bits 0–3 divided by 4 | 2/4 |
| 2 | Ones in bits 0–1 divided by 2 | 2/2 |
| 3 | Ones in bits 4–5 divided by 2 | 1/2 |
| 4 | Bit 0 | 1 |
| 5 | Bit 2 | 0 |
| 6 | Bit 4 | 1 |
| 7 | Bit 6 | 1 |

Change which half to count, which pair to count in each half, and which bit to predict in each pair. These seven independent choices give 128 variants. All 256 bytes can be recovered exactly in each variant given accurate outputs.

To decode the example, bits 4–7 contain 5 − 2 = 3 ones. Bits 6–7 contain 3 − 1 = 2 ones. Since bit 6 is 1, bit 7 must be 1. The decoder keeps fractional estimates until the last subtraction. If a pair’s estimated count minus its direct bit is at least 0.5, the inferred bit is 1. Otherwise it is 0. The direct bit always wins when predictions conflict.

With **Float stream** off, the four predicted fractions guide later decisions. After each decision, training feeds back both source bits and generation feeds back the sampled bit and its inferred partner. Noise applies independently to the two feedback bits. Accuracy covers all eight bits. The table shows direct and inferred accuracy separately, along with MAE for each predicted count.

In default order, enabled extras other than Retry precede the four counts. The whole-byte count **Ones** is included automatically. **Min ones** and **Max ones** remain optional. **Retry** applies to the four direct decisions. With **Float stream** off, **Shuffle position encodings** changes position IDs while preserving execution order.

## Float stream

Enable **Float stream** under **Prediction mode** for any of the four architectures. **Shuffle execution order** changes the order in which the model receives position IDs during training, prompt warm-up and generation. The model always runs high-level predictions first, including all counts, transitions, bounds and balance fields. It then predicts the individual bits. The seed shuffles each group separately. Switch off **Shuffle execution order** to run in position ID order.

### Training order

Under **Generated text → Training order**, set the order for each group independently while Float stream and Shuffle execution order are enabled. All bytes in one chunk use the same order. The text stays in sequence, each task keeps its position ID and Retry follows its bit. You can change these settings during training. Generation and held-out evaluation keep the model’s fixed seeded order.

Both groups default to **1 randomized order**. The seed fixes the order once, so every training chunk uses the same order as generation. Choose **Restore model order** to return to these defaults during training without changing weights or restarting the optimizer. **Reset** also restores both defaults when it reloads the built-in weights.

* **Extra predictions** includes the split counts when enabled. **Disabled** uses position ID order. **1 randomized order** uses the model’s fixed seeded order. For **2**, **3** or **4 randomized orders**, each chunk picks uniformly from a fixed set of distinct orders that includes the seeded one. Two extra predictions allow only two orders.
* **Bits** set to **Disabled** runs from bit 0 to bit 7. **50% ↑ / 50% ↓** chooses 0 to 7 or 7 to 0 with equal probability for each chunk, independently of the extra predictions. The same direction can occur several times in a row. In split mode only the four direct bits participate. **1 randomized order** uses the fixed seeded order.
* With **Reshuffle every chunk**, the seed, start offset and visit number determine the order. The trainer exhausts the possible permutations of the groups using this setting before repeating for that excerpt. It counts visits separately for each offset, chunk length and combination of groups being reshuffled.

Pausing and switching A/B phases preserve these counters and random streams. Replacing the training text clears visit counts. Loading weights restarts all random streams and counters. The browser remembers both controls separately from the weight file.

### Output positions

**Output positions** starts with the byte `A` (`01000001`). The raw value is the training target. The resolved value translates it into bits, counts or a signed balance. For example, T1 has four transitions, so its target is 4 ÷ 8 = 0.500. Ones has two set bits, so its target is 2 ÷ 8 = 0.250. Retry depends on the attempt and has no fixed target for the byte.

**Default** restores numeric order and the example byte `A`. **Shuffle** changes the order and the example byte, even when shuffling is disabled in the sidebar. The preview checks all 256 bytes and collects the distinct targets for each enabled field. It picks a set of bytes that covers them all, including 0 and 1, then shuffles the set. The counter shows your progress. Every row describes the same byte, so related fields can share a value. For example, Min ones and Max ones always have the same target.

The first click previews the model seed if it produces a different order. Further clicks use fresh example seeds. Choose a model seed from the dropdown to see its order again. These controls only change the preview. With Float stream off, shuffling changes the position IDs within each group and leaves the fields in execution order. With Float stream on, read the shuffled fields from top to bottom. With **8 bits**, T1–T4, both ones bounds, Ones and seed 42, the model receives IDs 1, 6, 5, 0, 4, 2, 3 for the high-level predictions, then 8, 9, 11, 12, 10, 14, 7, 13 for the bits. **Retry** keeps the last position ID and is a control for each direct bit, outside the data stream.

For example, use the default split groups, enable T1–T4, both ones bounds and Retry, then shuffle with seed 42. The first four targets for `A` are Count 0–3 (0.25), Count 4–5 (0), Max ones (0.25) and T4 (0.5). The first direct bit is Bit 0, after all ten high-level predictions. The last value of one byte enters history before the first prediction of the next byte.

* Prompt warm-up uses the source values in execution order. The page defaults to ground truth for bits and the model’s estimates for counts, transitions, balance and bounds. Turn off **Use predicted counts during training** to supply true counts again. Those values can reveal information about later bits that the model will have to predict for itself during generation. The loss target stays the same in both cases.
* While drafting a byte, generation feeds back the model’s continuous estimates and sampled 0/1 bits by default. Split mode reconstructs the missing bits after the full set of predictions. Those inferred bits never become additional inputs.
* Forward-Forward uses a rolling window of one byte’s worth of values and updates recurrent memory after every item. The Transformers project the previous scalar into a learned vector and add the current position embedding. NCM groups the feedback into byte slots and uses earlier values of the current byte to refine its prediction. All four models center floats using `2x − 1`.
* Training accuracy can benefit from earlier correct counts in the same byte. Use the held-out comparison below to judge what happens when the model supplies all its own values.

### Bit feedback

With **Float stream** enabled, open **Generated text → Bit feedback**. The two menus change what the next step receives, even during a run. They apply to all eight direct bits in **8 bits** and the four direct bits in **4 counts + 4 bits**. Counts, bounds, inferred bits and prompt warm-up keep their usual behavior.

| Choice | During training | During generation |
| --- | --- | --- |
| Default | **Ground truth** uses the bit from the training text | **Sampled draft bit** uses the provisional bit, or **Sampled bit** uses the written bit with the alphabet off |
| Predicted probability | Predicted probability of 1 | Predicted probability of 1 |
| Predicted bit | 1 if the probability is at least 0.5, otherwise 0 | Same threshold |

For example, after Retry the model might predict 0.73 and temperature sampling might pick 0. The next step within the byte receives 0 with sampled feedback, 0.73 with **Predicted probability** or 1 with **Predicted bit**. The probability is taken before temperature. Feedback noise applies last. Set both noise sliders to zero and turn off noise shuffling to isolate the effect.

Training always scores against the true targets. With predicted feedback, each Transformer makes a sequential pass to collect the inputs, then replays them for the gradient update. Feedback values are held constant during that update. This costs extra training time. Forward-Forward and the NCM decoder already predict sequentially.

## Choose training precision

The **Precision** menu above **Load weights** controls all selected models. Both WebAssembly engines are included in the page. The setting applies to weights, activations, gradients, optimizer state and generation.

- **32-bit (FP32)** uses 4 bytes per value.
- **64-bit (FP64)** is the startup default and preserves the full precision of the built-in weights. It uses 8 bytes per value. It preserves every FP32 weight exactly and gives subsequent updates more precision. It cannot recover digits lost in earlier rounding.

To continue a saved run at a different precision, choose **Load weights**, select the file, change **Training precision** and click **Load weights** in the dialog. Click **Resume** to train. The dialog defaults to the precision stored in the file.

You can also change **Precision** while paused without downloading a file. This converts the current weights and starts a fresh optimizer, random sequences, counters and training history. Switching from FP64 to FP32 rounds the weights. Save a copy first if you want to keep the original precision. If conversion would produce an infinite value, the page keeps the existing models.

**Start from scratch** and **Reset** keep the selected precision. Reset loads the built-in weights at that precision. Reloading the page returns to FP64.

## Save and load weights

**Save weights** downloads a single `.pnb` file for all loaded models, including those with training turned off. You can save while training or paused. Each model finishes its current batch before saving. The file includes the model settings in effect at that point, including the seed, prediction mode, extra predictions and shuffle settings. You can save an edited learning rate or Looped Transformer position encoding while paused. Other paused edits take effect on **Resume**.

Choose **Load weights** or drop a `.pnb` file on the page before training or while paused. The page replaces the current models only after every new model has loaded successfully. Loading restores the models paused. Click **Generate** to sample immediately or **Resume** to train from those weights. The optimizer, random sequences, counters and history start fresh.

While paused, check any missing architecture to add it with fresh weights. It shares the current precision, prediction mode, extra predictions and training data. Existing models keep their weights, optimizer state and history. You can configure or remove a new model until its first training step. **Generate** and **Save weights** include it immediately. Once a model trains or you load its weights, it stays selected under **Architectures**.

The page keeps your current training text, prompt, feedback, noise and sampling controls. To reproduce a sample, use the same text, prompt and generation settings. **Live samples** uses the model seed. The file contains no training text or prompt.

The binary format starts with `PNB2`, a little-endian 32-bit header length and a 32-bit FNV-1a checksum of the remaining bytes. A UTF-8 JSON header contains the format version and each model's settings and byte count. The weights follow in parameter visit order as little-endian floats. FP32 files retain the original version 1 format. FP64 files use version 2 with a header field of `"precision":64` and store all 64 bits of every weight.

## Saved settings

The browser remembers your prompt, generation controls, noise levels and expanded panels. On localhost and the hosted site, the page also remembers your choice of Frankenstein or Shakespeare. Each reload restores the built-in snapshot’s architectures, model settings and extra predictions.

Use **Save weights** before resetting or reloading to keep a copy of your trained models. Training progress, generated samples and uploaded files stay in memory only. If you used your own files, select them again after reloading.

**Reset** stops training, clears the run history and reloads the built-in Transformer, Looped Transformer and NCM in a paused state. It keeps your current text, prompt, temperature and other sampling controls. **Start from scratch** clears the weights and history and unlocks all model settings.

## Training data

Open the **Training data** tab or click the current source in the sidebar. **Choose files** replaces the built-in book. The numbered list shows the order and size of each file. All models train on the same stream of bytes. The page joins the training portions in file order with no added spaces or newlines. The [validation split](#exact-next-byte-accuracy) also keeps reserved bytes out of the training alphabet.

- **Replace all** swaps the entire list in one selection. Canceling the picker or choosing unreadable or entirely empty files keeps the current data.
- **Add files** or drop more files onto the page to append them. Load a `.pnb` weights file separately.
- **Remove** takes one file out of the list. **Clear all** empties the list in one click. Removing the last file or clearing all data pauses training and keeps the model weights. Generation uses individual bits until a training alphabet is available again.
- Select files or a built-in book to enable training again. **Resume** continues a paused run.

Training continues on the current text while the new one loads. Each model finishes its current batch and starts a fresh reporting interval when it switches. Weights, optimizer state, step counts, total bytes processed and accuracy history carry over. A paused model waits for **Resume**. Use **Start from scratch** for fresh weights on the selected text.

## Pause and adjust training

To train only NCM, pause and uncheck **Transformer** and **Looped Transformer** under **Learning rates**. Leave **NCM** checked and click **Resume**. Pause again to change which models train. At least one model must be checked to resume.

Unchecked models still generate text. Their weights, optimizer state and step counts stay fixed. The checkboxes keep their state across pauses in this run. **Reset**, **Start from scratch**, loading a weights file or reloading the page enables training for all included models again.

**Learning rates** are editable before, during and after training. Type a rate from 0.0000001 to 0.1 and press **Enter** or **Tab**. The arrows adjust by 0.0000001, or by a finer increment for values with more decimal places. The next batch uses the new rate. If an error stopped training, **Start from scratch** keeps your edited rates for the new run.

**Pause** waits for each model to finish its current work. When **Resume** appears, the other fields below become editable. The model keeps its weights, optimizer state, random sequences, counters and accuracy history. Generating while paused uses the current model.

| While paused | What you can change |
| --- | --- |
| All models | Edit each model under **Learning rates**, or use the copy button beside a rate to apply it to all selected models. Adjust chunk size in bytes under **Model settings**. |
| Forward-Forward | Goodness threshold and memory α |
| Both Transformers and NCM | Weight decay |
| Looped Transformer | Standard RoPE or 2D RoPE, applied immediately |
| Retry enabled | Random retry chance for all selected models |

A new chunk size changes the training excerpt length and the amount of prompt used for generation. The Transformers also resize their attention window. The byte counter keeps the actual total across all chunk sizes. Removing a loaded or trained model, changing its width, depth, heads or seed, or changing the output layout requires **Start from scratch**. Training text and noise controls remain available while running.

## Random padding

The built-in models use **Random padding**. Each training chunk starts with a uniformly sampled 1–7 low bits of its first byte. For a draw of 3, positions `76543210` become `210`. In a 16-byte chunk the next 15 bytes stay intact, so the chunk contains 123 bits. Discarded bits are never replaced with zeros or carried into the next byte.

* **8 bits** trains on the retained bit positions in their usual execution order, including any shuffle. Whole-byte predictions are skipped for the partial byte. Accuracy and loss include the retained bits. Count metrics use only complete bytes.
* **4 counts + 4 bits** uses the retained bits as initial context, since partial pairs can lack a partner. Scoring begins with the next complete byte.

The seed controls padding lengths independently of chunk selection, noise and sampling. Generation is unchanged. The progress counter measures scored bits in byte units. **Start from scratch** unlocks this setting.

## Model settings

The built-in Looped Transformer has width 48 and a default learning rate of 0.000001. The Transformer has width 32 and a default learning rate of 0.000003. Both use four heads. The built-in NCM has width 32, two heads and a learning rate of 0.000002. All three use two layers or loops, 16-byte chunks and seed 42. **Reset** restores these settings and the built-in weights. Loading your own weights restores the rates saved in the file.

**Weights** in each model heading shows the number of trainable parameters, including biases, before training. It updates as you edit the settings and extra predictions. Adding a layer increases the count for Forward-Forward, Transformer and NCM. Increasing Loops keeps the count fixed because the Looped Transformer reuses one block.

Forward-Forward supports **1–16 layers**. Transformer and NCM support 1–6 layers and Looped Transformer supports 1–6 loops. **Copy shared fields to selected** copies the five common settings. When Forward-Forward has more than six layers, copying preserves the other models’ depths and copies the other four settings.

| Model | Additional settings | What they control |
| --- | --- | --- |
| Forward-Forward | Threshold θ (2.5), Memory α (0.3) | Each layer compares its goodness with θ. After each bit or float, α sets the fraction of memory replaced with current activity. Zero disables this memory, and one replaces it entirely. |
| Transformer | Heads (4), Weight decay (0.01) | Attention splits the width among heads. Each layer has separate weights. AdamW shrinks weights during training, with zero disabling decay. |
| Looped Transformer | Heads (4), Weight decay (0.01), Position encoding (Standard RoPE) | The same controls apply to a single block that runs once per loop with shared weights. |
| NCM | Heads (2), Weight decay (0.01) | Each attention head mixes positions at the same resolution. The model reuses its stack at each resolution. |

Use the same seed and chunk size for matching training excerpts at each step. The seed also controls model initialization, noise, shuffled position labels and sampling. When the selected architectures have different seeds, choose a seed in the **Shuffle** preview to inspect its order. The corpus, extra predictions, noise controls and generation controls stay shared.

### Looped Transformer position encoding

While paused, open **Model settings → Looped Transformer → Position encoding**. Switching refreshes the sample and held-out score immediately. It preserves the weights, optimizer state and training history. To compare the two encodings on identical weights, switch back before resuming training.

* **Standard RoPE** advances one position per prediction step. The built-in snapshot and older weight files use this setting.
* **2D RoPE** uses separate rotations for the byte index and the prediction slot within that byte. The slot stays attached to its prediction when execution order is shuffled. Each direct bit has a separate retry slot when Retry is enabled. Both axes use a frequency base of 10,000. Each attention head needs at least four dimensions. When the number of rotary pairs is odd, the byte axis gets the extra pair.

Both encodings use the same learned parameters. Switching changes attention immediately, so accuracy can drop sharply on a model trained with a different encoding. Save a copy before fine-tuning. **Save weights** records the encoding, and **Reset** returns to the built-in Standard RoPE model.

## Choosing the next byte

**Use training alphabet** is on by default in the browser. Change it while paused with **Live samples** on to compare both samplers with the same weights. The setting affects generation only.

1. Draft a byte one position at a time using the selected bit feedback, Retry and execution order. Save the probability for each bit. In split mode, infer the partner probability by subtracting the direct bit probability from the predicted pair count and clipping to 0–1.
2. As in the reference, consider each distinct byte that has a successor in the training text. For a one-byte file, use that single byte. Sum the eight log probabilities for each candidate and subtract squared errors for transitions, bounds and balance, including the 4× directional penalties. The structural counts already inform the bits. Changing the training text updates the alphabet immediately.
3. Rank bytes for the three variants or draw a single byte using temperature. Replay that chosen byte through the original context in execution order with generation noise. The next prediction then sees the selected byte even with **Predicted probability** feedback. The draft used a temporary copy of memory. This costs a second pass during generation and approximates candidate probabilities using one draft shared by all candidates.

The ranked rows share the first draft at temperature zero and break score ties by lower byte value. Each branch has separate memory and the same initial noise seed. If the training alphabet has fewer than three choices, the missing rows say so. Turn off the alphabet to score all 256 bytes in ranked mode, or to write individual bits directly in single-sample mode. Both methods work on bytes, so a sequence can still have invalid UTF-8.

### Forward-Forward comparison

The results below predate grouped shuffling. Run `node compare-feedback.mjs` in this directory to compare feedback settings with the current engine. The script trains on the first 90% of Shakespeare and evaluates 1,024 evenly spaced prompts of 16 bytes from the remaining 10%. Each run uses 83,072 updates, 16 bytes per update, width 32, depth 2, learning rate 0.003, shuffled Float stream, ground truth bits and cycling noise. The 17 positions are the eight bits plus T1, Ones, Balance and both bounds for each. The model uses predicted probabilities during generation with zero feedback noise.

| Training counts | Sampler | Exact next byte | Distinct bytes per 32 | Adjacent repeats |
| --- | --- | ---: | ---: | ---: |
| Ground truth | Direct bits | 9.8% | 3.59 | 43.6% |
| Ground truth | Training alphabet | 12.6% | 3.70 | 31.3% |
| Predicted | Direct bits | 13.2% | 3.43 | 26.5% |
| Predicted | Training alphabet | 15.8% | 4.82 | 1.2% |

Results average seeds 42–44. Each seed also changes execution order. Exact matches use temperature zero. Always guessing a space scored 166/1,024 (16.2%). The other columns use 32 continuations of 32 bytes per seed after `To be ` at temperature 0.15. Adjacent repeats count equal neighboring bytes. This misses longer cycles such as `hehehehe`. Fewer repeats alone do not establish that the text is readable.

## Temperature and feedback noise

**Temperature** controls sampled bits and, with the training alphabet enabled, the final byte selection. At zero, the model takes the more likely bit at each step and the highest scoring candidate for the final selection. Higher temperatures make less likely bits easier to sample. **Feedback noise** acts after that choice. For example, the model might write a 1, then receive a 0 in its history when it makes its next prediction. The written 1 stays in the output.

To explore sampling alone, leave **During generation** at 0% and vary temperature. To explore recovery from errors, set temperature to 0 and increase generation noise.

Both sliders run from 0% to 100% and take effect without a reset. Each bit gets one chance to be replaced by an independent random 0 or 1 as it enters the model’s history. The replacement can match the original. At 5% noise, about 2.5% of the bits actually change. In float mode, each selected value is replaced by the corresponding target for an independent random byte.

- **During training** defaults to **5%**. The model learns from a noisy history while the original text supplies every target, including counts and transitions.
- **Shuffle 1%, 2%, 4%, 8%, 16%** uses one rate per training update. Every five updates, the model draws a new random order of all five rates. The average is **6.2%**. Models with the same seed use the same order. Uncheck to return to the slider value. Rechecking resumes the cycle.
- **During generation** defaults to **0%**. Only the copy of the value fed back into the model can change. The prompt and bytes already generated stay intact.

To compare continuations, leave **Live samples** on, pause training, and adjust **During generation**. The weights and sampling seed stay fixed. Return the slider to zero to reproduce the clean sample. To compare training rates from scratch, choose **Start from scratch** between runs and keep the seed, training data and step count the same.

## How predictions work

With **Float stream** off, both prediction modes use the partial byte as an input lookup. Samples are unrestricted bytes, so invalid UTF-8 is possible.

* Forward-Forward uses a rolling eight-bit lookup, position input, partial byte, and leaky recurrent activations. ReLU layers train locally on squared activation norms. The summed goodness margins give the bit logit. This bit-stream adaptation uses Adam.
* The causal Transformer embeds the preceding bit (or completed pair), position and partial byte. It uses rotary attention, pre-normalization, GELU and AdamW. Both Transformer variants keep independent key/value caches per depth and use their own chunk length for the attention window.

### NCM (next concept modeling)

NCM starts with trained weights. If you load a file without NCM, check **NCM** under **Architectures** while paused to add a fresh model. To train NCM alone, choose **Start from scratch** and select only **NCM**. For a fresh NCM, try a learning rate of **0.002**, width 32, two layers and 16-byte chunks. Save a trained NCM with **Save weights** to use it again.

This is a small byte-level adaptation of [Next-Concept Modeling](https://arxiv.org/abs/2610.14162). A concept here is a learned code for a recurring bit pattern. Four bytes can cross word boundaries or even split a UTF-8 character. The codes have no prescribed linguistic meaning.

* **Learn the codes.** Represent each byte as eight values of −1 or +1. Pick the closest of 32 learned vectors to the mean of the four bytes. Subtract that vector from each byte and repeat for each pair, then for each individual byte. Each resolution has its own codebook. Training adjusts the selected vectors toward their targets alongside the predictor.
* **Predict a plan.** From completed feedback, predict one code for the group, two for its pairs and four for its bytes. At each level the attention layers see the same past and the coarser predicted reconstruction. Positions at that level attend to each other in parallel. The tokenizer supplies training targets only. Each new prompt starts a fresh plan with its available history.
* **Read out the plan.** The model proposes the next four bytes’ bit and auxiliary scores together. A small decoder refines each score using the two most recent bytes and earlier fields in the current byte. The first byte primes the history. With four-byte chunks the model replans after three more bytes, matching the available training span.

The reported loss measures the same direct bits as for the other models. The code prediction and codebook updates are additional training objectives. To try a simple learning check, repeat `one two three! ` in a training file, set temperature to zero and prompt with `one `. Compare the continuation with `two three! ` and check held-out accuracy. Success on repeated text says little about generating new prose.

## Optional predictions

**T1–T4** compare each bit with the bit one to four places ahead, wrapping around the byte. Both 0 → 1 and 1 → 0 count. Divide the changes by 8 to get the normalized target. For `00001111`, T1 counts one change in the middle and one at wraparound, giving 2 ÷ 8 = 0.250. For `01010101`, T1 counts all eight changes and T2 counts none.

**Ones** (formerly **Count**), **Min ones** and **Max ones** all target the fraction of ones. For `11010011`, the target is 5/8. Min penalizes underestimates four times as heavily as overestimates. Max reverses this weighting.

In **8 bits** mode with all extra predictions enabled, the 21 position labels are T1–T4, Min T1, Max T1, Min ones, Max ones, Balance, Min balance, Max balance, Ones, bits 0–7 and Retry. With **Float stream** off, Shuffle permutes input IDs within each group once using the seed and preserves prediction order. Each model sees earlier predicted hints, with no gradients through those estimates. The true counts are only loss targets.

**Retry** is a shared decision position reused per bit. Forward-Forward recomputes goodness with the proposed probability and attempt index as feedback. Transformers insert one causal Retry token per bit before revealing that bit. Each token supplies three successive corrections to the bit logit and their gates. NCM predicts these corrections and gates alongside its byte proposals. Gates learn from the reduction in squared error and a cost of 0.02 times the retry number. Only training can randomly override a stop. A retried bit counts once for accuracy and loss.

## Build and test

Run from this directory. The existing [NCM crate](../ncm/rust/) supplies numerical operations, automatic differentiation, random numbers and optimizer utilities. The byte-level tokenizer, predictor and decoder live in [concept.rs](rust/src/concept.rs).

```sh
rustup target add wasm32-unknown-unknown
./build.sh
node test.mjs
cargo test --manifest-path rust/Cargo.toml
cargo test --manifest-path rust/Cargo.toml --features f64
cargo run --release --manifest-path rust/Cargo.toml --example sample -- 10000
```

The example trains all four models on Frankenstein, then prints samples and cumulative training statistics. Its first argument sets the number of updates per model. The optional second argument is a decimal mask. Bits 0 to 7 enable T1, T2, T3, T4, Min ones, Max ones, Ones and Retry respectively. Set bit 8 (mask 256) for **4 counts + 4 bits**. Bits 9–11 select the alternate half and pairs. Bits 12–15 select the odd bit in each pair. For example, use `10000 256` for the split layout above.

If the macOS linker reports an unknown `arm64e.x1` architecture in the macOS 27.2 SDK, these native checks also work with the installed 26.5 SDK. Set `export SDKROOT=/Library/Developer/CommandLineTools/SDKs/MacOSX26.5.sdk` in the current terminal before the native Cargo commands. The browser build runs independently of that SDK.

## Testing recovery after a single error

The [recovery example](rust/examples/recovery.rs) trains on the first 90% of Frankenstein before the Gutenberg end marker. Each run compares the same 512 excerpts from the remaining 10%. In each excerpt, it flips one feedback bit in the ninth byte, then supplies correct bits again. It measures accuracy on the eight predictions immediately after the error. A clean pass scores those same positions without a flip.

Each cell shows **clean accuracy / accuracy after one error**. The table averages seeds 42–44, with 4,096 predictions per condition per seed. Each model trained for 1,500 updates on 16-byte chunks with width 32, depth 2, learning rate 0.003 and extra predictions disabled. The [per-seed results](recovery.csv) include exact hit counts.

| Training noise | Forward-Forward | Transformer | Looped Transformer |
| --- | ---: | ---: | ---: |
| 0% | 81.74% / 70.01% | 82.03% / 72.04% | 83.11% / 72.36% |
| 1% | 81.85% / 72.38% | 81.67% / 73.57% | 81.86% / 73.44% |
| 2% | 81.69% / 73.30% | 82.14% / 73.57% | 81.35% / 73.67% |
| 4% | 81.57% / 73.38% | 81.89% / 74.50% | 80.64% / 73.94% |
| 5% | 81.48% / 73.72% | 81.32% / 74.18% | 80.74% / 74.00% |
| 6.2% | 81.27% / 73.85% | 80.24% / 73.75% | 80.92% / 73.90% |
| 8% | 80.85% / 74.19% | 80.63% / 74.30% | 79.87% / 73.61% |
| 16% | 80.39% / 74.21% | 79.52% / 74.57% | 79.09% / 73.97% |
| Shuffled | 81.33% / 73.93% | 81.29% / 74.12% | 81.12% / 74.05% |

Every noise setting improved average accuracy after an error over the 0% baseline. For the Transformer, 4% came within 0.07 percentage points of 16% after an error while preserving 2.38 points more clean accuracy.

The shuffled cycle edged out fixed 6.2% on both measures for each model. The post-error differences were small (0.07–0.37 percentage points) and varied by seed. Three seeds leave the ranking uncertain. This short test isolates one wrong bit. It leaves open whether noise improves longer passages where the model feeds back all its own predictions.

Reproduce the comparison from this directory with the following command.

```sh
for seed in 42 43 44; do
  cargo run --release --manifest-path rust/Cargo.toml --example recovery -- 1500 "$seed" --sweep
done
```

## Float stream benchmark on Frankenstein

These measurements predate the change to fixed position IDs. The shuffled float runs used the execution step as the model input ID. The current version shuffles high-level predictions and bits separately and sends each task’s own ID, so a seeded rerun may give different results.

The [native Rust benchmark](rust/examples/float_stream.rs) trains on the first 90% of the book before the Gutenberg end marker. It uses 512 fixed 16-byte prompts from the remaining 10%. For each prompt the model generates all positions of the following byte at temperature zero before seeing any part of the target. Each cell gives **bit accuracy / exact byte accuracy**, averaged over seeds 42, 43 and 44.

| Architecture | Updates | Original feedback | Shuffled floats | Ordered floats |
| --- | ---: | ---: | ---: | ---: |
| Forward-Forward, 10 layers | 2,000 | 67.15% / 3.71% | 69.21% / 5.21% | 72.17% / 8.27% |
| Transformer, 2 layers | 2,000 | 71.26% / 6.64% | 70.64% / 6.25% | 69.51% / 6.38% |
| Looped Transformer, 2 loops | 2,000 | 71.33% / 7.62% | 67.90% / 5.14% | 66.30% / 2.41% |
| Forward-Forward, 10 layers | 20,000 | 68.28% / 3.71% | 68.17% / 3.97% | 67.14% / 7.81% |

All runs used **4 counts + 4 bits**, default groups, T1–T4, both ones bounds, 10% random Retry, cycling training noise and clean generation. Width was 32, chunk size 16 bytes and learning rate 0.003. The original feedback used shuffled position labels. The models saw the same chunks for each seed. Removing the bit and prefix lookup tables reduced parameter counts, particularly for Forward-Forward (25,248 to 13,088). This compares complete configurations at equal update counts.

The early Forward-Forward gain with shuffled floats disappeared at 20,000 updates. Ordered floats matched more exact bytes, but the continuations remained repetitive. Always choosing the training majority at each bit position (byte 0x60) scored 2,978 of 4,096 bits, or 72.71%, on the same prompts. None of the three-seed averages beat that simple baseline. The [full results](float-stream.csv) include a 96-byte sample after `I was ` for every run at temperature 0.8 with sampling seed 42. Control characters appear as dots and invalid UTF-8 as �.

Run from this directory to repeat the comparison with the current model. The CSV modes `bits`, `float` and `ordered_float` correspond to the three columns above.

```sh
for seed in 42 43 44; do
  cargo run --release --manifest-path rust/Cargo.toml --example float_stream -- 2000 "$seed"
  cargo run --release --manifest-path rust/Cargo.toml --example float_stream -- 20000 "$seed" --forward
done
```
