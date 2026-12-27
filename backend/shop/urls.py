from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register(r"expenses", views.ExpenseViewSet, basename="expense")
router.register(r"sales", views.DailySaleViewSet, basename="sale")
router.register(r"workers", views.WorkerViewSet, basename="worker")
router.register(r"wages", views.WagePaymentViewSet, basename="wage")

urlpatterns = [
    path("", include(router.urls)),
    path("health/", views.health_view, name="health"),
    path("dashboard/", views.dashboard_view, name="dashboard"),
    path("reports/daily/", views.daily_report_view, name="report-daily"),
    path("reports/weekly/", views.weekly_report_view, name="report-weekly"),
    path("reports/monthly/", views.monthly_report_view, name="report-monthly"),
    path("settings/", views.settings_view, name="settings"),
    path("backup/json/", views.backup_json_view, name="backup-json"),
    path("backup/sqlite/", views.backup_sqlite_view, name="backup-sqlite"),
    path("backup/csv/", views.backup_csv_view, name="backup-csv"),
]
