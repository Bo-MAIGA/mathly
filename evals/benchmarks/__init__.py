from evals.benchmarks import custom_mi, gsm8k, math_dataset

BENCHMARKS = {
    "gsm8k": gsm8k.charger,
    "math": math_dataset.charger,
    "custom_mi": custom_mi.charger,
}
