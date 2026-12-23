from datetime import datetime, timedelta
from typing import Dict, Any, List
from backend.database import get_db
from backend.models.schemas import AdherenceStatsResponse

def calculate_adherence(patient_id: str) -> AdherenceStatsResponse:
    today = datetime.now().date()
    today_str = today.strftime("%Y-%m-%d")
    week_ago = today - timedelta(days=6)
    month_ago = today - timedelta(days=29)

    with get_db() as conn:
        cursor = conn.cursor()

        # 1. Weekly data
        cursor.execute("""
        SELECT 
            d.scheduled_date,
            d.status,
            s.time_of_day
        FROM dose_events d
        JOIN medication_schedules s ON d.schedule_id = s.id
        WHERE d.patient_id = ? AND d.scheduled_date >= ? AND d.scheduled_date <= ?
        ORDER BY d.scheduled_date ASC
        """, (patient_id, week_ago.strftime("%Y-%m-%d"), today_str))
        week_events = cursor.fetchall()

        # 2. Monthly data
        cursor.execute("""
        SELECT status FROM dose_events 
        WHERE patient_id = ? AND scheduled_date >= ? AND scheduled_date <= ?
        """, (patient_id, month_ago.strftime("%Y-%m-%d"), today_str))
        month_events = cursor.fetchall()

        # Process Weekly Stats
        expected_week = 0
        taken_week = 0
        missed_week = 0
        pending_week = 0

        morning_expected = 0
        morning_taken = 0
        night_expected = 0
        night_taken = 0

        # Group by day
        day_map: Dict[str, Dict[str, Any]] = {}
        for offset in range(6, -1, -1):
            d_date = (today - timedelta(days=offset))
            d_str = d_date.strftime("%Y-%m-%d")
            day_name = d_date.strftime("%a")  # e.g. 'Mon', 'Tue'
            day_map[d_str] = {
                "day": day_name,
                "date": d_str,
                "expected": 0,
                "taken": 0,
                "missed": 0,
                "percentage": 100.0
            }

        for ev in week_events:
            d_str = ev["scheduled_date"]
            status = ev["status"]
            tod = ev["time_of_day"]

            # Count expected (exclude future pending or count all scheduled)
            expected_week += 1
            if d_str in day_map:
                day_map[d_str]["expected"] += 1

            if status == "TAKEN":
                taken_week += 1
                if d_str in day_map:
                    day_map[d_str]["taken"] += 1
                if tod == "morning":
                    morning_taken += 1
                elif tod == "night":
                    night_taken += 1
            elif status == "MISSED":
                missed_week += 1
                if d_str in day_map:
                    day_map[d_str]["missed"] += 1
            elif status == "PENDING":
                pending_week += 1

            if tod == "morning":
                morning_expected += 1
            elif tod == "night":
                night_expected += 1

        # Calculate percentages for each day
        weekly_history = []
        for d_str, data in day_map.items():
            exp = data["expected"]
            tak = data["taken"]
            if exp > 0:
                data["percentage"] = round((tak / exp) * 100.0, 1)
            else:
                data["percentage"] = 100.0
            weekly_history.append(data)

        # Weekly adherence percentage
        completed_expected_week = taken_week + missed_week
        if completed_expected_week > 0:
            weekly_percentage = round((taken_week / completed_expected_week) * 100.0, 1)
        else:
            weekly_percentage = 100.0 if taken_week > 0 else 0.0

        # Today stats
        today_data = day_map.get(today_str, {"expected": 0, "taken": 0, "missed": 0})
        today_resolved = today_data["taken"] + today_data["missed"]
        if today_resolved > 0:
            today_percentage = round((today_data["taken"] / today_resolved) * 100.0, 1)
        else:
            today_percentage = 100.0 if today_data["taken"] > 0 else 0.0

        # Monthly adherence percentage
        m_taken = sum(1 for m in month_events if m["status"] == "TAKEN")
        m_missed = sum(1 for m in month_events if m["status"] == "MISSED")
        m_resolved = m_taken + m_missed
        monthly_percentage = round((m_taken / m_resolved) * 100.0, 1) if m_resolved > 0 else weekly_percentage

        # Pattern detection
        morn_pct = (morning_taken / morning_expected * 100.0) if morning_expected > 0 else 100.0
        night_pct = (night_taken / night_expected * 100.0) if night_expected > 0 else 100.0

        pattern_insight = None
        pattern_action = None

        if (morn_pct - night_pct) >= 15.0 or (night_expected - night_taken) >= 2:
            pattern_insight = "Your evening medicines are being missed more frequently."
            pattern_action = "Would you like stronger evening reminders?"

        # Streak calculation (days with >= 80% adherence)
        streak = 0
        for item in reversed(weekly_history):
            if item["percentage"] >= 80.0 and item["expected"] > 0:
                streak += 1
            elif item["expected"] > 0:
                break

        return AdherenceStatsResponse(
            today_percentage=today_percentage,
            weekly_percentage=weekly_percentage,
            monthly_percentage=monthly_percentage,
            expected_doses=expected_week,
            taken_doses=taken_week,
            missed_doses=missed_week,
            pending_doses=pending_week,
            streak_days=max(streak, 1),
            weekly_history=weekly_history,
            pattern_insight=pattern_insight,
            pattern_action=pattern_action
        )
