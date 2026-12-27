from datetime import date, timedelta
from decimal import Decimal

from django.test import TestCase
from rest_framework.test import APIClient

from shop.models import DailySale, Expense, WagePayment, Worker


class TeaShopAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.day = date(2026, 12, 20)
        self.worker = Worker.objects.create(
            name="Ramesh",
            role="Tea Master",
            phone="9848011111",
            default_daily_wage=Decimal("500.00"),
        )

    def test_expense_crud_and_validation(self):
        # Invalid zero/negative amount rejected
        bad = self.client.post(
            "/api/expenses/",
            {
                "item_name": "Milk",
                "category": "milk",
                "amount": 0,
                "date": self.day.isoformat(),
            },
            format="json",
        )
        self.assertEqual(bad.status_code, 400)

        # Create valid expense
        r1 = self.client.post(
            "/api/expenses/",
            {
                "item_name": "Fresh Milk",
                "category": "milk",
                "amount": 1200,
                "date": self.day.isoformat(),
                "notes": "Morning delivery",
            },
            format="json",
        )
        self.assertEqual(r1.status_code, 201)
        exp_id = r1.data["id"]

        # Create second expense same day
        self.client.post(
            "/api/expenses/",
            {
                "item_name": "Tea Powder",
                "category": "tea_powder",
                "amount": 400,
                "date": self.day.isoformat(),
            },
            format="json",
        )

        # List with date filter returns accurate total
        listing = self.client.get(f"/api/expenses/?date={self.day.isoformat()}")
        self.assertEqual(listing.status_code, 200)
        self.assertEqual(listing.data["count"], 2)
        self.assertEqual(listing.data["total_amount"], 1600.0)

        # Edit expense and verify updated total
        upd = self.client.patch(
            f"/api/expenses/{exp_id}/", {"amount": 1350}, format="json"
        )
        self.assertEqual(upd.status_code, 200)
        listing2 = self.client.get(f"/api/expenses/?date={self.day.isoformat()}")
        self.assertEqual(listing2.data["total_amount"], 1750.0)

        # Delete expense
        deleted = self.client.delete(f"/api/expenses/{exp_id}/")
        self.assertEqual(deleted.status_code, 204)
        listing3 = self.client.get(f"/api/expenses/?date={self.day.isoformat()}")
        self.assertEqual(listing3.data["total_amount"], 400.0)

    def test_daily_sales_duplicate_prevention_and_differences(self):
        # Create matching record
        r1 = self.client.post(
            "/api/sales/",
            {
                "date": self.day.isoformat(),
                "token_machine_sales": 5000,
                "cash_collected": 3000,
                "upi_collected": 2000,
            },
            format="json",
        )
        self.assertEqual(r1.status_code, 201)
        self.assertEqual(r1.data["total_collections"], 5000.0)
        self.assertEqual(r1.data["difference"], 0.0)
        self.assertEqual(r1.data["status"], "match")
        sale_id = r1.data["id"]

        # Duplicate date blocked with helpful error including existing_id
        dup = self.client.post(
            "/api/sales/",
            {
                "date": self.day.isoformat(),
                "token_machine_sales": 5200,
                "cash_collected": 3200,
                "upi_collected": 2000,
            },
            format="json",
        )
        self.assertEqual(dup.status_code, 400)
        self.assertIn("date", dup.data)
        self.assertEqual(dup.data["existing_id"][0], str(sale_id))

        # Update to below token sales
        upd_below = self.client.patch(
            f"/api/sales/{sale_id}/", {"upi_collected": 1850}, format="json"
        )
        self.assertEqual(upd_below.status_code, 200)
        self.assertEqual(upd_below.data["difference"], -150.0)
        self.assertEqual(upd_below.data["status"], "below")

        # Update to above token sales
        upd_above = self.client.patch(
            f"/api/sales/{sale_id}/", {"cash_collected": 3250}, format="json"
        )
        self.assertEqual(upd_above.status_code, 200)
        self.assertEqual(upd_above.data["difference"], 100.0)
        self.assertEqual(upd_above.data["status"], "above")

    def test_dashboard_calculations_and_empty_day(self):
        # Empty day should return zeroes and no_record status
        empty_day = self.day + timedelta(days=5)
        empty_dash = self.client.get(f"/api/dashboard/?date={empty_day.isoformat()}")
        self.assertEqual(empty_dash.status_code, 200)
        self.assertFalse(empty_dash.data["has_sales_record"])
        self.assertEqual(empty_dash.data["collection_status"], "no_record")
        self.assertEqual(empty_dash.data["total_collections"], 0.0)
        self.assertEqual(empty_dash.data["total_expenses"], 0.0)
        self.assertEqual(empty_dash.data["total_wages"], 0.0)
        self.assertEqual(empty_dash.data["estimated_remaining"], 0.0)

        # Populate a full day
        DailySale.objects.create(
            date=self.day,
            token_machine_sales=Decimal("6000.00"),
            cash_collected=Decimal("3500.00"),
            upi_collected=Decimal("2450.00"),
        )
        Expense.objects.create(
            item_name="Milk", category="milk", amount=Decimal("1400.00"), date=self.day
        )
        Expense.objects.create(
            item_name="Sugar", category="sugar", amount=Decimal("200.00"), date=self.day
        )
        wage = WagePayment.objects.create(
            worker=self.worker, date=self.day, amount=Decimal("500.00")
        )

        dash = self.client.get(f"/api/dashboard/?date={self.day.isoformat()}")
        self.assertEqual(dash.status_code, 200)
        self.assertEqual(dash.data["token_machine_sales"], 6000.0)
        self.assertEqual(dash.data["total_collections"], 5950.0)
        self.assertEqual(dash.data["collection_difference"], -50.0)
        self.assertEqual(dash.data["collection_status"], "below")
        self.assertEqual(dash.data["total_expenses"], 1600.0)
        self.assertEqual(dash.data["total_wages"], 500.0)
        # 5950 - 1600 - 500 = 3850
        self.assertEqual(dash.data["estimated_remaining"], 3850.0)

        # Editing old wage payment updates dashboard immediately
        self.client.patch(f"/api/wages/{wage.id}/", {"amount": 600}, format="json")
        dash2 = self.client.get(f"/api/dashboard/?date={self.day.isoformat()}")
        self.assertEqual(dash2.data["total_wages"], 600.0)
        self.assertEqual(dash2.data["estimated_remaining"], 3750.0)

    def test_worker_history_protection(self):
        WagePayment.objects.create(
            worker=self.worker, date=self.day, amount=Decimal("500.00")
        )
        res = self.client.delete(f"/api/workers/{self.worker.id}/")
        self.assertEqual(res.status_code, 400)
        self.assertEqual(res.data["code"], "worker_has_payments")

        # Deactivating works and preserves records
        toggle = self.client.post(f"/api/workers/{self.worker.id}/toggle-active/")
        self.assertEqual(toggle.status_code, 200)
        self.assertFalse(toggle.data["is_active"])
        self.assertEqual(toggle.data["total_paid"], 500.0)

    def test_weekly_and_monthly_reports(self):
        d1 = date(2026, 12, 14)  # Monday
        d2 = date(2026, 12, 16)  # Wednesday
        DailySale.objects.create(
            date=d1,
            token_machine_sales=Decimal("5000.00"),
            cash_collected=Decimal("3000.00"),
            upi_collected=Decimal("2000.00"),
        )
        DailySale.objects.create(
            date=d2,
            token_machine_sales=Decimal("4000.00"),
            cash_collected=Decimal("2500.00"),
            upi_collected=Decimal("1400.00"),
        )
        Expense.objects.create(
            item_name="Milk", category="milk", amount=Decimal("1000.00"), date=d1
        )
        WagePayment.objects.create(
            worker=self.worker, date=d2, amount=Decimal("500.00")
        )

        weekly = self.client.get("/api/reports/weekly/?date=2026-12-16")
        self.assertEqual(weekly.status_code, 200)
        self.assertEqual(weekly.data["start_date"], "2026-12-14")
        self.assertEqual(weekly.data["end_date"], "2026-12-20")
        self.assertEqual(len(weekly.data["days"]), 7)
        self.assertEqual(weekly.data["totals"]["total_collections"], 8900.0)
        self.assertEqual(weekly.data["totals"]["total_expenses"], 1000.0)
        self.assertEqual(weekly.data["totals"]["total_wages"], 500.0)
        self.assertEqual(weekly.data["totals"]["estimated_remaining"], 7400.0)
        self.assertEqual(weekly.data["totals"]["days_matched"], 1)
        self.assertEqual(weekly.data["totals"]["days_differed"], 1)

        monthly = self.client.get("/api/reports/monthly/?year=2026&month=12")
        self.assertEqual(monthly.status_code, 200)
        self.assertEqual(len(monthly.data["days"]), 31)
        self.assertEqual(monthly.data["totals"]["total_collections"], 8900.0)

    def test_backup_endpoints(self):
        Expense.objects.create(
            item_name="Milk", category="milk", amount=Decimal("500.00"), date=self.day
        )
        j = self.client.get("/api/backup/json/")
        self.assertEqual(j.status_code, 200)
        self.assertIn("application/json", j["Content-Type"])
        self.assertIn(b"Milk", j.content)

        sq = self.client.get("/api/backup/sqlite/")
        self.assertEqual(sq.status_code, 200)
        self.assertTrue(sq.content.startswith(b"SQLite format 3"))

        csv_res = self.client.get("/api/backup/csv/?type=expenses")
        self.assertEqual(csv_res.status_code, 200)
        self.assertIn(b"Milk", csv_res.content)
