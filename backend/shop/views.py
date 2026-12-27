import csv
import io
import json
import sqlite3
import tempfile
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path

from django.conf import settings
from django.db import connection
from django.db.models import Count, Max, Q, Sum
from django.db.models.functions import Coalesce
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action, api_view
from rest_framework.response import Response

from .models import DailySale, Expense, ShopSettings, WagePayment, Worker
from .serializers import (
    DailySaleSerializer,
    ExpenseSerializer,
    ShopSettingsSerializer,
    WagePaymentSerializer,
    WorkerSerializer,
)
from .services import (
    build_daily_summary,
    build_range_summary,
    get_category_breakdown,
    get_month_bounds,
    get_week_bounds,
)


def _parse_date(value: str | None, fallback: date | None = None) -> date | None:
    if not value:
        return fallback
    try:
        return date.fromisoformat(value)
    except ValueError:
        return None


def _today_local() -> date:
    return timezone.localdate()


class ExpenseViewSet(viewsets.ModelViewSet):
    serializer_class = ExpenseSerializer
    queryset = Expense.objects.all()

    def get_queryset(self):
        qs = super().get_queryset()
        date_param = self.request.query_params.get("date")
        start_param = self.request.query_params.get("start_date")
        end_param = self.request.query_params.get("end_date")
        category = self.request.query_params.get("category")
        search = self.request.query_params.get("search")

        if date_param:
            parsed = _parse_date(date_param)
            if parsed:
                qs = qs.filter(date=parsed)
        if start_param:
            parsed = _parse_date(start_param)
            if parsed:
                qs = qs.filter(date__gte=parsed)
        if end_param:
            parsed = _parse_date(end_param)
            if parsed:
                qs = qs.filter(date__lte=parsed)
        if category and category != "all":
            qs = qs.filter(category=category)
        if search:
            qs = qs.filter(
                Q(item_name__icontains=search.strip())
                | Q(notes__icontains=search.strip())
            )
        return qs

    def list(self, request, *args, **kwargs):
        qs = self.get_queryset()
        serializer = self.get_serializer(qs, many=True)
        total = qs.aggregate(total=Coalesce(Sum("amount"), Decimal("0.00")))["total"]
        return Response(
            {
                "results": serializer.data,
                "count": qs.count(),
                "total_amount": float(total),
                "by_category": get_category_breakdown(qs),
            }
        )


class DailySaleViewSet(viewsets.ModelViewSet):
    serializer_class = DailySaleSerializer
    queryset = DailySale.objects.all()

    def get_queryset(self):
        qs = super().get_queryset()
        date_param = self.request.query_params.get("date")
        start_param = self.request.query_params.get("start_date")
        end_param = self.request.query_params.get("end_date")

        if date_param:
            parsed = _parse_date(date_param)
            if parsed:
                qs = qs.filter(date=parsed)
        if start_param:
            parsed = _parse_date(start_param)
            if parsed:
                qs = qs.filter(date__gte=parsed)
        if end_param:
            parsed = _parse_date(end_param)
            if parsed:
                qs = qs.filter(date__lte=parsed)
        return qs

    @action(detail=False, methods=["get"], url_path="by-date")
    def by_date(self, request):
        target = _parse_date(request.query_params.get("date"), _today_local())
        if target is None:
            return Response(
                {"detail": "Invalid date format. Use YYYY-MM-DD."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        sale = DailySale.objects.filter(date=target).first()
        if not sale:
            return Response({"exists": False, "date": target.isoformat(), "record": None})
        return Response(
            {
                "exists": True,
                "date": target.isoformat(),
                "record": self.get_serializer(sale).data,
            }
        )


class WorkerViewSet(viewsets.ModelViewSet):
    serializer_class = WorkerSerializer

    def get_queryset(self):
        qs = Worker.objects.annotate(
            total_paid=Coalesce(Sum("payments__amount"), Decimal("0.00")),
            payment_count=Count("payments"),
            last_paid_date=Max("payments__date"),
        ).order_by("-is_active", "name")
        include_inactive = self.request.query_params.get("include_inactive", "true")
        if include_inactive.lower() == "false":
            qs = qs.filter(is_active=True)
        return qs

    def destroy(self, request, *args, **kwargs):
        worker = self.get_object()
        if worker.payments.exists():
            return Response(
                {
                    "detail": "This worker has wage payment history and cannot be deleted. Please deactivate them instead to preserve records.",
                    "code": "worker_has_payments",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        worker.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["post"], url_path="toggle-active")
    def toggle_active(self, request, pk=None):
        worker = self.get_object()
        worker.is_active = not worker.is_active
        worker.save(update_fields=["is_active", "updated_at"])
        refreshed = self.get_queryset().get(pk=worker.pk)
        return Response(self.get_serializer(refreshed).data)


class WagePaymentViewSet(viewsets.ModelViewSet):
    serializer_class = WagePaymentSerializer
    queryset = WagePayment.objects.select_related("worker").all()

    def get_queryset(self):
        qs = super().get_queryset()
        date_param = self.request.query_params.get("date")
        start_param = self.request.query_params.get("start_date")
        end_param = self.request.query_params.get("end_date")
        worker_param = self.request.query_params.get("worker")

        if date_param:
            parsed = _parse_date(date_param)
            if parsed:
                qs = qs.filter(date=parsed)
        if start_param:
            parsed = _parse_date(start_param)
            if parsed:
                qs = qs.filter(date__gte=parsed)
        if end_param:
            parsed = _parse_date(end_param)
            if parsed:
                qs = qs.filter(date__lte=parsed)
        if worker_param and worker_param != "all":
            qs = qs.filter(worker_id=worker_param)
        return qs

    def list(self, request, *args, **kwargs):
        qs = self.get_queryset()
        serializer = self.get_serializer(qs, many=True)
        total = qs.aggregate(total=Coalesce(Sum("amount"), Decimal("0.00")))["total"]
        return Response(
            {
                "results": serializer.data,
                "count": qs.count(),
                "total_amount": float(total),
            }
        )


@api_view(["GET"])
def dashboard_view(request):
    date_str = request.query_params.get("date")
    if date_str:
        target = _parse_date(date_str)
        if target is None:
            return Response(
                {"detail": "Invalid date format. Use YYYY-MM-DD."},
                status=status.HTTP_400_BAD_REQUEST,
            )
    else:
        target = _today_local()

    summary = build_daily_summary(target)
    expenses = ExpenseSerializer(
        Expense.objects.filter(date=target).order_by("-id"), many=True
    ).data
    wages = WagePaymentSerializer(
        WagePayment.objects.filter(date=target).select_related("worker").order_by("-id"),
        many=True,
    ).data
    summary["expenses"] = expenses
    summary["wages"] = wages
    summary["shop"] = ShopSettingsSerializer(ShopSettings.get_solo()).data
    return Response(summary)


@api_view(["GET"])
def daily_report_view(request):
    date_str = request.query_params.get("date")
    start_str = request.query_params.get("start_date")
    end_str = request.query_params.get("end_date")

    if start_str and end_str:
        start = _parse_date(start_str)
        end = _parse_date(end_str)
        if not start or not end or start > end:
            return Response(
                {"detail": "Invalid date range."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(build_range_summary(start, end, include_empty_days=False))

    target = _parse_date(date_str, _today_local())
    if target is None:
        return Response(
            {"detail": "Invalid date format. Use YYYY-MM-DD."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    summary = build_daily_summary(target)
    summary["expenses"] = ExpenseSerializer(
        Expense.objects.filter(date=target).order_by("-id"), many=True
    ).data
    summary["wages"] = WagePaymentSerializer(
        WagePayment.objects.filter(date=target).select_related("worker").order_by("-id"),
        many=True,
    ).data
    return Response(summary)


@api_view(["GET"])
def weekly_report_view(request):
    date_str = request.query_params.get("date")
    target = _parse_date(date_str, _today_local())
    if target is None:
        return Response(
            {"detail": "Invalid date format. Use YYYY-MM-DD."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    start, end = get_week_bounds(target)
    return Response(build_range_summary(start, end, include_empty_days=True))


@api_view(["GET"])
def monthly_report_view(request):
    today = _today_local()
    try:
        year = int(request.query_params.get("year", today.year))
        month = int(request.query_params.get("month", today.month))
        if not (1 <= month <= 12) or not (2000 <= year <= 2100):
            raise ValueError
    except ValueError:
        return Response(
            {"detail": "Invalid year or month."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    start, end = get_month_bounds(year, month)
    data = build_range_summary(start, end, include_empty_days=True)
    data["year"] = year
    data["month"] = month
    return Response(data)


@api_view(["GET", "PATCH", "PUT"])
def settings_view(request):
    obj = ShopSettings.get_solo()
    if request.method == "GET":
        return Response(ShopSettingsSerializer(obj).data)
    serializer = ShopSettingsSerializer(
        obj, data=request.data, partial=(request.method == "PATCH")
    )
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data)


@api_view(["GET"])
def health_view(request):
    return Response(
        {
            "status": "ok",
            "date": _today_local().isoformat(),
            "counts": {
                "expenses": Expense.objects.count(),
                "sales": DailySale.objects.count(),
                "workers": Worker.objects.count(),
                "wages": WagePayment.objects.count(),
            },
        }
    )


@api_view(["GET"])
def backup_json_view(request):
    payload = {
        "exported_at": datetime.now().isoformat(),
        "app": "Tea Shop Daily Management System",
        "settings": ShopSettingsSerializer(ShopSettings.get_solo()).data,
        "expenses": ExpenseSerializer(
            Expense.objects.all().order_by("date", "id"), many=True
        ).data,
        "sales": DailySaleSerializer(
            DailySale.objects.all().order_by("date"), many=True
        ).data,
        "workers": WorkerSerializer(
            Worker.objects.all().order_by("id"), many=True
        ).data,
        "wages": WagePaymentSerializer(
            WagePayment.objects.select_related("worker").all().order_by("date", "id"),
            many=True,
        ).data,
    }
    filename = f"tea_shop_backup_{_today_local().isoformat()}.json"
    response = HttpResponse(
        json.dumps(
            payload,
            indent=2,
            ensure_ascii=False,
            default=lambda o: float(o) if isinstance(o, Decimal) else str(o),
        ),
        content_type="application/json; charset=utf-8",
    )
    response["Content-Disposition"] = f'attachment; filename="{filename}"'
    return response


@api_view(["GET"])
def backup_sqlite_view(request):
    tmp = tempfile.NamedTemporaryFile(suffix=".sqlite3", delete=False)
    tmp_path = Path(tmp.name)
    tmp.close()
    try:
        db_name = str(settings.DATABASES["default"]["NAME"])
        if db_name == ":memory:" or "memory" in db_name:
            connection.ensure_connection()
            dump_sql = "\n".join(connection.connection.iterdump())
            dst = sqlite3.connect(str(tmp_path))
            dst.executescript(dump_sql)
            dst.close()
        else:
            db_path = Path(db_name)
            if not db_path.exists():
                tmp_path.unlink(missing_ok=True)
                return Response(
                    {"detail": "Database file not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )
            src = sqlite3.connect(str(db_path))
            dst = sqlite3.connect(str(tmp_path))
            src.backup(dst)
            dst.close()
            src.close()
    except sqlite3.Error as exc:
        if tmp_path.exists():
            tmp_path.unlink(missing_ok=True)
        return Response(
            {"detail": f"Could not create backup: {exc}"},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    filename = f"tea_shop_db_{_today_local().isoformat()}.sqlite3"
    data = tmp_path.read_bytes()
    tmp_path.unlink(missing_ok=True)
    response = HttpResponse(data, content_type="application/x-sqlite3")
    response["Content-Disposition"] = f'attachment; filename="{filename}"'
    return response


@api_view(["GET"])
def backup_csv_view(request):
    export_type = request.query_params.get("type", "expenses")
    buf = io.StringIO()
    writer = csv.writer(buf)

    if export_type == "expenses":
        writer.writerow(["Date", "Item Name", "Category", "Amount", "Notes"])
        for e in Expense.objects.all().order_by("date", "id"):
            writer.writerow(
                [e.date.isoformat(), e.item_name, e.get_category_display(), f"{e.amount:.2f}", e.notes]
            )
    elif export_type == "sales":
        writer.writerow(
            ["Date", "Token Machine Sales", "Cash Collected", "UPI Collected", "Total Collections", "Difference", "Status", "Notes"]
        )
        for s in DailySale.objects.all().order_by("date"):
            writer.writerow(
                [
                    s.date.isoformat(),
                    f"{s.token_machine_sales:.2f}",
                    f"{s.cash_collected:.2f}",
                    f"{s.upi_collected:.2f}",
                    f"{s.total_collections:.2f}",
                    f"{s.difference:.2f}",
                    s.status,
                    s.notes,
                ]
            )
    elif export_type == "wages":
        writer.writerow(["Date", "Worker Name", "Role", "Amount", "Notes"])
        for w in WagePayment.objects.select_related("worker").all().order_by("date", "id"):
            writer.writerow(
                [w.date.isoformat(), w.worker.name, w.worker.role, f"{w.amount:.2f}", w.notes]
            )
    else:
        return Response(
            {"detail": "Invalid CSV type. Use expenses, sales, or wages."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    filename = f"tea_shop_{export_type}_{_today_local().isoformat()}.csv"
    content = "\ufeff" + buf.getvalue()
    response = HttpResponse(content, content_type="text/csv; charset=utf-8")
    response["Content-Disposition"] = f'attachment; filename="{filename}"'
    return response
