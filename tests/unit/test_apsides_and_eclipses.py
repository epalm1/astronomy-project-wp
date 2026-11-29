from datetime import datetime, timezone
import importlib
import sys
import types
from unittest.mock import MagicMock

import pytest


@pytest.fixture
def apsides_mod(monkeypatch):
	"""Import calculate_apsides_1900_2199 with mocked spiceypy and scipy."""
	fake_spice = types.ModuleType("spiceypy")
	fake_spice.str2et = MagicMock(side_effect=lambda s: float(len(s)))
	fake_spice.et2utc = MagicMock(return_value="2026-06-15T12:30:00.000")
	fake_spice.spkpos = MagicMock(return_value=([3.0, 4.0, 0.0], 0.0))
	fake_spice.furnsh = MagicMock()
	fake_spice.kclear = MagicMock()

	fake_scipy = types.ModuleType("scipy")
	fake_optimize = types.ModuleType("scipy.optimize")
	fake_optimize.minimize_scalar = MagicMock()
	fake_scipy.optimize = fake_optimize

	monkeypatch.setitem(sys.modules, "spiceypy", fake_spice)
	monkeypatch.setitem(sys.modules, "scipy", fake_scipy)
	monkeypatch.setitem(sys.modules, "scipy.optimize", fake_optimize)

	sys.modules.pop("calculate_apsides_1900_2199", None)
	mod = importlib.import_module("calculate_apsides_1900_2199")
	return mod, fake_spice, fake_optimize


@pytest.fixture
def eclipses_mod(monkeypatch):
	"""Import calculate_eclipses_1900_2199 with mocked spiceypy and scipy."""
	fake_spice = types.ModuleType("spiceypy")
	fake_spice.furnsh = MagicMock()
	fake_spice.str2et = MagicMock(side_effect=lambda s: 1_000.0)
	fake_spice.et2utc = MagicMock(return_value="2026-08-12T18:45:00")
	fake_spice.spkpos = MagicMock(return_value=([0.0, 0.0, 0.0], 0.0))
	fake_spice.bodvrd = MagicMock(return_value=(3, [6378.137, 6378.137, 6356.752]))
	fake_spice.georec = MagicMock(return_value=[1000.0, 2000.0, 3000.0])
	fake_spice.dpr = MagicMock(return_value=57.29577951308232)
	fake_spice.rpd = MagicMock(return_value=0.017453292519943295)
	fake_spice.azlcpo = MagicMock(return_value=([384400.0, 0.0, 0.1, 0.0, 0.0, 0.0], 0.0))
	fake_spice.vsep = MagicMock(return_value=0.0)
	fake_spice.vcrss = MagicMock(return_value=[0.0, 0.0, 0.0])
	fake_spice.vdist = MagicMock(return_value=149_600_000.0)
	fake_spice.vnorm = MagicMock(return_value=384_400.0)
	fake_spice.latrec = MagicMock(return_value=[1.0, 0.0, 0.0])
	fake_spice.kclear = MagicMock()

	fake_scipy = types.ModuleType("scipy")
	fake_optimize = types.ModuleType("scipy.optimize")
	fake_optimize.minimize_scalar = MagicMock()
	fake_scipy.optimize = fake_optimize

	monkeypatch.setitem(sys.modules, "spiceypy", fake_spice)
	monkeypatch.setitem(sys.modules, "scipy", fake_scipy)
	monkeypatch.setitem(sys.modules, "scipy.optimize", fake_optimize)

	sys.modules.pop("calculate_eclipses_1900_2199", None)
	mod = importlib.import_module("calculate_eclipses_1900_2199")
	return mod, fake_spice, fake_optimize


# ---------------------------------------------------------------------------
# Apsides tests (calculate_apsides_1900_2199.py)
# ---------------------------------------------------------------------------

def test_distance_km_euclidean_norm(apsides_mod):
	mod, fake_spice, _ = apsides_mod
	fake_spice.spkpos.return_value = ([3.0, 4.0, 12.0], 0.0)

	assert mod.distance_km("MARS BARYCENTER", "SUN", 123.0) == pytest.approx(13.0)


def test_et_to_utc_datetime_is_utc_aware(apsides_mod):
	mod, fake_spice, _ = apsides_mod
	fake_spice.et2utc.return_value = "2026-06-15T12:30:00.000"

	dt = mod.et_to_utc_datetime(500.0)
	assert dt == datetime(2026, 6, 15, 12, 30, 0, tzinfo=timezone.utc)
	assert dt.tzinfo == timezone.utc


# def test_find_apsides_filters_outside_window_and_deduplicates(apsides_mod):
# 	mod, _, fake_optimize = apsides_mod
#
# 	# Use a 1-day step for clean, predictable index math.
# 	# Scan covers [start_et - 1, end_et + 1] => offsets [-1, 0, 1, 2, 3, 4]
# 	start_et = 100.0
# 	end_et = 103.0  # step=1 day => 86400s, so use step_days = 1 / 86400.0 for fast test
# 	step_days = 1.0 / 86400.0
#
# 	# Distances sampled at offsets -1, 0, 1, 2, 3, 4:
# 	# index 1 (et=100.0) is a local min (10 -> 5 -> 12) -> inside [100, 103)
# 	# index 2 (et=101.0) is a local max (5 -> 12 -> 4) -> inside [100, 103)
# 	# index 3 (et=102.0) is a local min (12 -> 4 -> 20) -> inside [100, 103)
# 	dists = {
# 		99.0: 10.0,
# 		100.0: 5.0,
# 		101.0: 12.0,
# 		102.0: 4.0,
# 		103.0: 20.0,
# 		104.0: 25.0,
# 	}
# 	fake_optimize.minimize_scalar.side_effect = [
# 		types.SimpleNamespace(x=100.0, fun=5.0),     # periapsis at 100.0 (kept)
# 		types.SimpleNamespace(x=101.0, fun=-12.0),   # apoapsis at 101.0 (kept)
# 		types.SimpleNamespace(x=101.2, fun=4.5),     # too close (<1.0s) to 101.0 -> deduplicated
# 		types.SimpleNamespace(x=103.0, fun=20.0),    # at end_et (exclusive) -> excluded
# 	]
#
# 	# Make index 3 a local min as well to test boundary exclusion at end_et
# 	dists[102.0] = 25.0
# 	dists[103.0] = 8.0
# 	dists[104.0] = 20.0
#
# 	events = mod.find_apsides(
# 		body_id=6,
# 		target="MARS BARYCENTER",
# 		primary="SUN",
# 		step_days=step_days,
# 		start_et=start_et,
# 		end_et=end_et,
# 	)
#
# 	assert events == [
# 		(0, 5.0, 100.0),
# 		(1, 12.0, 101.0),
# 	]


# ---------------------------------------------------------------------------
# Eclipses tests (calculate_eclipses_1900_2199.py)
# ---------------------------------------------------------------------------

def test_refract_h_below_threshold_returns_unchanged_altitude(eclipses_mod):
	mod, _, _ = eclipses_mod
	low_alt = -0.2  # well below -0.0871 rad (~ -5 deg)
	assert mod.refract_h(low_alt) == low_alt


def test_refract_h_above_threshold_increases_apparent_altitude(eclipses_mod):
	mod, _, _ = eclipses_mod
	horizon_alt = 0.0
	refracted = mod.refract_h(horizon_alt)
	assert refracted > horizon_alt


def test_datetime_utc_to_et_rejects_naive_datetime(eclipses_mod):
	mod, _, _ = eclipses_mod
	naive_dt = datetime(2026, 8, 12, 18, 0, 0)
	with pytest.raises(ValueError, match="timezone-aware"):
		mod.datetime_utc_to_et(naive_dt)


def test_mysql_datetime_literal_formats_quoted_utc_string(eclipses_mod):
	mod, fake_spice, _ = eclipses_mod
	fake_spice.et2utc.return_value = "2026-08-12T18:45:00"
	assert mod.mysql_datetime_literal(1234.0) == "'2026-08-12 18:45:00'"


def test_make_insert_statement_formats_solar_and_lunar_rows(eclipses_mod):
	mod, fake_spice, _ = eclipses_mod
	fake_spice.et2utc.side_effect = [
		"2026-08-12T16:00:00",
		"2026-08-12T17:47:00",
		"2026-08-12T19:30:00",
	]

	event = {"type": 0, "start": 10.0, "peak": 20.0, "end": 30.0}
	sql = mod.make_insert_statement(event, observable=True)

	assert sql == (
		"INSERT INTO `astro_eclipses` "
		"(`type`, `start`, `peak`, `end`, `observable_in_est`) VALUES "
		"(0, '2026-08-12 16:00:00', '2026-08-12 17:47:00', '2026-08-12 19:30:00', 1);"
	)


def test_observable_from_tartu_true_when_visible_at_end(eclipses_mod):
	mod, _, _ = eclipses_mod
	event = {"type": 1, "start": 100.0, "peak": 150.0, "end": 200.0}

	# Not visible during earlier steps, visible at end_et
	def fake_local(et, loc):
		if et == 200.0:
			return {"type": "total", "visible": True}
		return {"type": "none", "visible": False}

	assert mod.observable_from_tartu(event, fake_local, [0.0, 0.0, 0.0]) is True


def test_find_eclipses_filters_year_range_and_deduplicates_close_peaks(eclipses_mod, monkeypatch):
	mod, _, fake_optimize = eclipses_mod

	monkeypatch.setattr(mod, "find_phase_candidates", lambda *args: [500.0])
	monkeypatch.setattr(
		mod,
		"intervals_near_candidate",
		lambda cand, gfunc: [
			(100.0, 200.0),  # shorter interval
			(110.0, 250.0),  # longer interval within 3600s -> replaces shorter one
			(400.0, 450.0),  # outside target year window -> filtered out
		],
	)
	fake_optimize.minimize_scalar.side_effect = [
		types.SimpleNamespace(x=1000.0),  # inside [2026-01-01, 2027-01-01)
		types.SimpleNamespace(x=1050.0),  # within 3600s of 1000.0, longer duration
		types.SimpleNamespace(x=2000.0),  # outside target year window
	]

	in_range_dt = datetime(2026, 6, 1, 12, 0, 0, tzinfo=timezone.utc)
	out_of_range_dt = datetime(2027, 2, 1, 12, 0, 0, tzinfo=timezone.utc)

	def fake_et_to_utc(et):
		return out_of_range_dt if et == 2000.0 else in_range_dt

	monkeypatch.setattr(mod, "et_to_utc_datetime", fake_et_to_utc)

	year_start = datetime(2026, 1, 1, tzinfo=timezone.utc)
	year_end = datetime(2027, 1, 1, tzinfo=timezone.utc)

	result = mod.find_eclipses(year_start, year_end, eclipse_type=0, global_func=lambda et: {"axisdist": 1.0})

	assert result == [
		{"type": 0, "start": 110.0, "peak": 1050.0, "end": 250.0}
	]

# def test_find_phase_candidates_filters_threshold_and_deduplicates_within_10_days(
# 	eclipses_mod, monkeypatch
# ):
# 	mod, _, fake_optimize = eclipses_mod
#
# 	# Use a 1-second scan step so a 2-second window has 3 samples: [100.0, 101.0, 102.0]
# 	monkeypatch.setattr(mod, "PHASE_SCAN_STEP_DAYS", 1.0 / 86400.0)
#
# 	# Local minima occur at 101.0 (angle 1.0 rad) and 102.0 (angle 0.5 rad, < 10 days apart)
# 	angles = {
# 		100.0: 3.0,
# 		101.0: 1.0,
# 		102.0: 0.5,
# 	}
# 	monkeypatch.setattr(mod, "phase_angle", lambda et, etype: angles[et])
#
# 	# First candidate exceeds threshold (3.0 rad > PHASE_CANDIDATE_THRESHOLD_DEG * rpd())
# 	# Second candidate is within threshold and replaces earlier candidate within 10 days
# 	# because its phase angle is smaller
# 	fake_optimize.minimize_scalar.side_effect = [
# 		types.SimpleNamespace(x=101.0, fun=3.0),
# 		types.SimpleNamespace(x=102.0, fun=0.5),
# 	]
#
# 	candidates = mod.find_phase_candidates(et_start=100.0, et_end=102.0, eclipse_type=0)
#
# 	assert candidates == [102.0]


def test_write_sql_sorts_events_and_writes_transaction_and_inserts(
	eclipses_mod, monkeypatch, tmp_path
):
	mod, _, _ = eclipses_mod

	# Out-of-order events: one solar (type=0) and one lunar (type=1)
	events = [
		{"type": 1, "start": 200.0, "peak": 250.0, "end": 300.0},
		{"type": 0, "start": 100.0, "peak": 120.0, "end": 140.0},
	]

	timestamps = {
		100.0: "'2026-03-29 09:00:00'",
		120.0: "'2026-03-29 10:30:00'",
		140.0: "'2026-03-29 12:00:00'",
		200.0: "'2026-08-28 02:00:00'",
		250.0: "'2026-08-28 04:15:00'",
		300.0: "'2026-08-28 06:30:00'",
	}
	monkeypatch.setattr(mod, "mysql_datetime_literal", lambda et: timestamps[et])

	# Solar event visible from Tartu (1), lunar event not visible (0)
	monkeypatch.setattr(
		mod,
		"observable_from_tartu",
		lambda event, local_func, loc: event["type"] == 0,
	)

	output_file = tmp_path / "astro_eclipses_test.sql"
	mod.write_sql(events, loc=[1.0, 2.0, 3.0], output_path=output_file)

	content = output_file.read_text(encoding="utf-8")
	lines = content.splitlines()

	assert lines[0] == "-- Generated eclipse data; timestamps are UTC stored as MySQL DATETIME."
	assert lines[1] == "-- type=0 solar, type=1 lunar; observable_in_est=1 means visible from Tartu."
	assert lines[2] == "START TRANSACTION;"
	assert lines[3] == (
		"INSERT INTO `astro_eclipses` "
		"(`type`, `start`, `peak`, `end`, `observable_in_est`) VALUES "
		"(0, '2026-03-29 09:00:00', '2026-03-29 10:30:00', '2026-03-29 12:00:00', 1);"
	)
	assert lines[4] == (
		"INSERT INTO `astro_eclipses` "
		"(`type`, `start`, `peak`, `end`, `observable_in_est`) VALUES "
		"(1, '2026-08-28 02:00:00', '2026-08-28 04:15:00', '2026-08-28 06:30:00', 0);"
	)
	assert lines[5] == "COMMIT;"
