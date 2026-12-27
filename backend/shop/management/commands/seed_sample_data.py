from datetime import timedelta
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.utils import timezone

from shop.models import DailySale, Expense, ShopSettings, WagePayment, Worker


class Command(BaseCommand):
    help = "Seed realistic sample data for initial testing of the Tea Shop system."

    def add_arguments(self, parser):
        parser.add_argument(
            "--force",
            action="store_true",
            help="Skip existing-data guard and only add missing dates.",
        )

    def handle(self, *args, **options):
        if not options["force"] and (
            Expense.objects.exists() or DailySale.objects.exists() or Worker.objects.exists()
        ):
            self.stdout.write(
                self.style.WARNING(
                    "Database already has records. Skipping seed (use --force to add missing sample dates)."
                )
            )
            return

        ShopSettings.objects.update_or_create(
            pk=1,
            defaults={
                "shop_name": "Sri Sai Tea Shop",
                "owner_name": "Venkatesh Rao",
                "default_language": "en",
                "currency_symbol": "₹",
            },
        )

        worker_specs = [
            ("Ramesh", "9848012345", "Tea Master", Decimal("500.00"), "Morning & evening shift"),
            ("Srinivas", "9848054321", "Counter & Helper", Decimal("400.00"), "Tokens and cleaning"),
            ("Lakshmi", "9848098765", "Kitchen Helper", Decimal("350.00"), "Part-time morning shift"),
        ]
        workers = []
        for name, phone, role, daily_wage, notes in worker_specs:
            w, _ = Worker.objects.get_or_create(
                name=name,
                defaults={
                    "phone": phone,
                    "role": role,
                    "default_daily_wage": daily_wage,
                    "is_active": True,
                    "notes": notes,
                },
            )
            workers.append(w)

        ramesh, srinivas, lakshmi = workers
        today = timezone.localdate()

        # 14 days of realistic tea shop data (index 0 = today, 13 = 13 days ago)
        # Tuple: (days_ago, token_sales, cash, upi, note)
        sales_plan = [
            (0, "6200", "3850", "2350", "Busy morning rush"),
            (1, "5800", "3450", "2300", "₹50 difference - check evening UPI screenshot"),
            (2, "6500", "4100", "2400", "All matched"),
            (3, "5400", "3120", "2300", "₹20 extra - likely loose change from morning"),
            (4, "5950", "3700", "2250", "Steady day"),
            (5, "7100", "4500", "2600", "Weekend high crowd"),
            (6, "4900", "3000", "1850", "Rainy evening, check small cash bills"),
            (7, "6000", "3650", "2350", "Matched"),
            (8, "5600", "3300", "2300", "Matched"),
            # Day 9 intentionally has no sales entry (shop closed for maintenance)
            (10, "6300", "3900", "2400", "Matched"),
            (11, "5750", "3500", "2250", "Matched"),
            (12, "6800", "4250", "2550", "Weekend special ginger tea"),
            (13, "5500", "3250", "2250", "Matched"),
        ]

        created_sales = 0
        for days_ago, token, cash, upi, note in sales_plan:
            d = today - timedelta(days=days_ago)
            _, created = DailySale.objects.get_or_create(
                date=d,
                defaults={
                    "token_machine_sales": Decimal(token),
                    "cash_collected": Decimal(cash),
                    "upi_collected": Decimal(upi),
                    "notes": note,
                },
            )
            if created:
                created_sales += 1

        created_expenses = 0
        for days_ago in range(14):
            if days_ago == 9:
                continue  # Keep closed day empty to test zero-expense days
            d = today - timedelta(days=days_ago)
            if Expense.objects.filter(date=d).exists() and options["force"]:
                continue

            milk_amt = Decimal("1440.00") if days_ago % 2 == 0 else Decimal("1280.00")
            entries = [
                ("Fresh Milk (20L–24L)", "milk", milk_amt, "Morning dairy delivery"),
            ]
            if days_ago % 2 == 0:
                entries.append(("Tea Powder (1kg)", "tea_powder", Decimal("420.00"), "Assam dust blend"))
            if days_ago % 3 == 0:
                entries.append(("Sugar (5kg)", "sugar", Decimal("225.00"), "Wholesale bag"))
            if days_ago % 3 == 1:
                entries.append(("Paper Cups & Ginger", "other_supplies", Decimal("310.00"), "2 packs cups + fresh ginger"))
            if days_ago % 5 == 0:
                entries.append(("Gas Cylinder / Cleaning", "misc", Decimal("180.00"), "Shop upkeep & soap"))

            if days_ago == 0:
                entries.append(("Biscuits & Snacks", "other_supplies", Decimal("260.00"), "Osmania biscuits tray"))

            for item, cat, amt, note in entries:
                Expense.objects.create(
                    item_name=item, category=cat, amount=amt, date=d, notes=note
                )
                created_expenses += 1

        created_wages = 0
        for days_ago in range(14):
            if days_ago == 9:
                continue  # Closed day
            d = today - timedelta(days=days_ago)
            if WagePayment.objects.filter(date=d).exists() and options["force"]:
                continue

            WagePayment.objects.create(
                worker=ramesh, date=d, amount=Decimal("500.00"), notes="Daily wage"
            )
            WagePayment.objects.create(
                worker=srinivas, date=d, amount=Decimal("400.00"), notes="Daily wage"
            )
            created_wages += 1
            created_wages += 1
            if days_ago % 2 == 0:
                WagePayment.objects.create(
                    worker=lakshmi, date=d, amount=Decimal("350.00"), notes="Morning shift"
                )
                created_wages += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"Sample data ready: {len(workers)} workers, {created_sales} sales days, "
                f"{created_expenses} expenses, {created_wages} wage payments."
            )
        )
