from django.contrib import admin

from .models import DailySale, Expense, ShopSettings, WagePayment, Worker


@admin.register(ShopSettings)
class ShopSettingsAdmin(admin.ModelAdmin):
    list_display = ("shop_name", "owner_name", "default_language", "currency_symbol")


@admin.register(Expense)
class ExpenseAdmin(admin.ModelAdmin):
    list_display = ("date", "item_name", "category", "amount")
    list_filter = ("category", "date")
    search_fields = ("item_name", "notes")


@admin.register(DailySale)
class DailySaleAdmin(admin.ModelAdmin):
    list_display = ("date", "token_machine_sales", "cash_collected", "upi_collected")
    list_filter = ("date",)


@admin.register(Worker)
class WorkerAdmin(admin.ModelAdmin):
    list_display = ("name", "role", "phone", "default_daily_wage", "is_active")
    list_filter = ("is_active",)
    search_fields = ("name", "role", "phone")


@admin.register(WagePayment)
class WagePaymentAdmin(admin.ModelAdmin):
    list_display = ("date", "worker", "amount")
    list_filter = ("date", "worker")
