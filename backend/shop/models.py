from decimal import Decimal

from django.core.validators import MinValueValidator
from django.db import models


class ShopSettings(models.Model):
    LANGUAGE_CHOICES = [
        ("en", "English"),
        ("te", "తెలుగు"),
    ]

    shop_name = models.CharField(max_length=120, default="Sri Sai Tea Shop")
    owner_name = models.CharField(max_length=120, blank=True, default="")
    default_language = models.CharField(
        max_length=5, choices=LANGUAGE_CHOICES, default="en"
    )
    currency_symbol = models.CharField(max_length=5, default="₹")
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Shop Settings"
        verbose_name_plural = "Shop Settings"

    def save(self, *args, **kwargs):
        self.pk = 1
        super().save(*args, **kwargs)

    @classmethod
    def get_solo(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    def __str__(self):
        return self.shop_name


class Expense(models.Model):
    CATEGORY_CHOICES = [
        ("milk", "Milk"),
        ("tea_powder", "Tea Powder"),
        ("sugar", "Sugar"),
        ("other_supplies", "Other Supplies"),
        ("misc", "Miscellaneous"),
    ]

    item_name = models.CharField(max_length=120)
    category = models.CharField(
        max_length=30, choices=CATEGORY_CHOICES, default="misc", db_index=True
    )
    amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))],
    )
    date = models.DateField(db_index=True)
    notes = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-date", "-id"]

    def __str__(self):
        return f"{self.date} - {self.item_name} (₹{self.amount})"


class DailySale(models.Model):
    date = models.DateField(unique=True, db_index=True)
    token_machine_sales = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.00"))],
    )
    cash_collected = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.00"))],
    )
    upi_collected = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.00"))],
    )
    notes = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-date"]

    @property
    def total_collections(self) -> Decimal:
        return (self.cash_collected or Decimal("0.00")) + (
            self.upi_collected or Decimal("0.00")
        )

    @property
    def difference(self) -> Decimal:
        return self.total_collections - (self.token_machine_sales or Decimal("0.00"))

    @property
    def status(self) -> str:
        diff = self.difference
        if diff == 0:
            return "match"
        return "below" if diff < 0 else "above"

    def __str__(self):
        return f"{self.date} - Sales ₹{self.token_machine_sales}"


class Worker(models.Model):
    name = models.CharField(max_length=100)
    phone = models.CharField(max_length=20, blank=True, default="")
    role = models.CharField(max_length=60, blank=True, default="")
    default_daily_wage = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal("0.00"))],
    )
    is_active = models.BooleanField(default=True, db_index=True)
    notes = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-is_active", "name"]

    def __str__(self):
        return self.name


class WagePayment(models.Model):
    worker = models.ForeignKey(
        Worker,
        on_delete=models.PROTECT,
        related_name="payments",
    )
    date = models.DateField(db_index=True)
    amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))],
    )
    notes = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-date", "-id"]

    def __str__(self):
        return f"{self.date} - {self.worker.name} (₹{self.amount})"
