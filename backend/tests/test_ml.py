from datetime import datetime, timedelta, timezone
from app.ml import make_frame, metrics

def test_make_frame_aggregates_multiple_meters_per_hour():
    start = datetime(2026, 1, 1, tzinfo=timezone.utc)
    rows = []
    for hour in range(240):
        stamp = start + timedelta(hours=hour)
        for meter, value in (("m1", 2.0), ("m2", 3.0)):
            rows.append({
                "measurement_at": stamp.isoformat(),
                "meter_id": meter,
                "consumption_kwh": value,
                "temperature_c": 22.0,
                "supply_hours": 12.0,
            })
    frame = make_frame(rows)
    assert len(frame) == 72
    assert float(frame["consumption_kwh"].iloc[0]) == 5.0

def test_metrics_are_zero_safe():
    result = metrics([0, 10, 20], [1, 9, 18])
    assert result["mae"] > 0
    assert result["rmse"] > 0
    assert result["zero_skipped_count"] == 1
    assert result["mape"] is not None
