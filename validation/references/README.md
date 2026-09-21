# DETONEX Reference Validation

This directory contains reference-comparison metadata and validation cases.

The purpose of this framework is to determine whether DETONEX output and an
external reference are directly comparable.

Reference data must never modify solver input, solver output, scientific
constants, model selection, or calculation logic.

## Comparison requirements

A comparison may be marked comparable only when the following are known and
compatible:

- reference source
- reference software or publication version
- case identifier
- composition or case revision
- initial temperature
- pressure where applicable
- charge density
- density basis
- units
- sign convention
- thermochemical reference state where applicable
- model or EOS context where applicable

## Comparison statuses

Allowed statuses:

- comparable
- missing_reference
- missing_detonex
- input_mismatch
- unit_mismatch
- sign_convention_mismatch
- reference_state_mismatch
- insufficient_metadata

Percentage differences must only be reported for cases marked `comparable`.

Missing values are not zero.

A zero reference value must not be used as the denominator of a percentage
difference.

Reference values are presentation and validation data only. They must not be
used to calibrate, tune, or alter DETONEX solver results.