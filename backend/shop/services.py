from calendar import monthrange
from datetime import date, timedelta
from decimal import Decimal

from django.db.models import Count, Sum
from django.db.models.functions import Coalesce

from .models import DailySale, Expense, WagePayment

ZERO = Decimal("0.00")

CATEGORY_ORDER = ["milk", "tea_powder", "sugar", "other_supplies", "misc"]
CATEGORY_LABELS = dict(Expense.CATEGORY_CHOICES)


def _to_float(val) -> float:
    if val is None:
        return 0.0
    return float(Decimal(val).quantize(Decimal("0.01")))


def _status_for_sale(has_record: bool, diff: Decimal) -> str:
    if not has_record:
        return "no_record"
    if diff == ZERO:
        return "match"
    return "below" if diff < ZERO else "above"


def get_category_breakdown(expenses_qs) -> list[dict]:
    totals_by_cat = {
        row["category"]: row
        for row in expenses_qs.values("category").annotate(
            total=Coalesce(Sum("amount"), ZERO),
            count=Count("id"),
        )
    }
    grand_total = sum((r["total"] for r in totals_by_cat.values()), ZERO)
    result = []
    for cat in CATEGORY_ORDER:
        row = totals_by_cat.get(cat)
        total = row["total"] if row else ZERO
        count = row["count"] if row else 0
        pct = float((total / grand_total * 100).quantize(Decimal("0.1"))) if grand_total > ZERO else 0.0
        result.append(
            {
                "category": cat,
                "label": CATEGORY_LABELS.get(cat, cat),
                "total": _to_float(total),
                "count": count,
                "percentage": pct,
            }
        )
    return result


def get_worker_breakdown(wages_qs) -> list[dict]:
    rows = (
        wages_qs.values("worker_id", "worker__name", "worker__role", "worker__is_active")
        .annotate(total=Coalesce(Sum("amount"), ZERO), count=Count("id"))
        .order_by("-total", "worker__name")
    )
    return [
        {
            "worker_id": r["worker_id"],
            "worker_name": r["worker__name"],
            "worker_role": r["worker__role"] or "",
            "is_active": r["worker__is_active"],
            "total": _to_float(r["total"]),
            "count": r["count"],
        }
        for r in rows
    ]


def build_daily_summary(target_date: date) -> dict:
    sale = DailySale.objects.filter(date=target_date).first()
    expenses_qs = Expense.objects.filter(date=target_date)
    wages_qs = WagePayment.objects.filter(date=target_date).select_related("worker")

    has_sales_record = sale is not None
    token_sales = sale.token_machine_sales if sale else ZERO
    cash = sale.cash_collected if sale else ZERO
    upi = sale.upi_collected if sale else ZERO
    total_collections = cash + upi
    diff = total_collections - token_sales if has_sales_record else ZERO
    status = _status_for_sale(has_sales_record, diff)

    total_expenses = expenses_qs.aggregate(total=Coalesce(Sum("amount"), ZERO))["total"]
    expense_count = expenses_qs.count()

    total_wages = wages_qs.aggregate(total=Coalesce(Sum("amount"), ZERO))["total"]
    wage_count = wages_qs.count()

    estimated_remaining = total_collections - total_expenses - total_wages

    return {
        "date": target_date.isoformat(),
        "has_sales_record": has_sales_record,
        "sales_record_id": sale.id if sale else None,
        "sales_notes": sale.notes if sale else "",
        "token_machine_sales": _to_float(token_sales),
        "cash_collected": _to_float(cash),
        "upi_collected": _to_float(upi),
        "total_collections": _to_float(total_collections),
        "collection_difference": _to_float(diff),
        "collection_status": status,
        "total_expenses": _to_float(total_expenses),
        "expense_count": expense_count,
        "total_wages": _to_float(total_wages),
        "wage_count": wage_count,
        "estimated_remaining": _to_float(estimated_remaining),
        "expenses_by_category": get_category_breakdown(expenses_qs),
        "wages_by_worker": get_worker_breakdown(wages_qs),
    }


def build_range_summary(start_date: date, end_date: date, include_empty_days: bool = True) -> dict:
    sales_map = {
        s.date: s
        for s in DailySale.objects.filter(date__gte=start_date, date__lte=end_date)
    }
    expenses_qs = Expense.objects.filter(date__gte=start_date, date__lte=end_date)
    wages_qs = WagePayment.objects.filter(
        date__gte=start_date, date__lte=end_date
    ).select_related("worker")

    expense_by_day = {
        r["date"]: r
        for r in expenses_qs.values("date").annotate(
            total=Coalesce(Sum("amount"), ZERO),
            count=Count("id"),
        )
    }
    wage_by_day = {
        r["date"]: r
        for r in wages_qs.values("date").annotate(
            total=Coalesce(Sum("amount"), ZERO),
            count=Count("id"),
        )
    }

    total_sales = ZERO
    total_cash = ZERO
    total_upi = ZERO
    total_expenses = ZERO
    total_wages = ZERO
    days_with_sales = 0
    days_matched = 0
    days_differed = 0
    daily_rows = []

    current = start_date
    while current <= end_date:
        sale = sales_map.get(current)
        exp_row = expense_by_day.get(current)
        wage_row = wage_by_day.get(current)

        has_sale = sale is not None
        has_any = has_sale or exp_row is not None or wage_row is not None

        if include_empty_days or has_any:
            s_sales = sale.token_machine_sales if sale else ZERO
            s_cash = sale.cash_collected if sale else ZERO
            s_upi = sale.upi_collected if sale else ZERO
            s_coll = s_cash + s_upi
            s_diff = s_coll - s_sales if has_sale else ZERO
            s_status = _status_for_sale(has_sale, s_diff)
            d_exp = exp_row["total"] if exp_row else ZERO
            d_exp_count = exp_row["count"] if exp_row else 0
            d_wage = wage_row["total"] if wage_row else ZERO
            d_wage_count = wage_row["count"] if wage_row else 0
            d_rem = s_coll - d_exp - d_wage

            if has_sale:
                days_with_sales += 1
                if s_diff == ZERO:
                    days_matched += 1
                else:
                    days_differed += 1

            total_sales += s_sales
            total_cash += s_cash
            total_upi += s_upi
            total_expenses += d_exp
            total_wages += d_wage

            daily_rows.append(
                {
                    "date": current.isoformat(),
                    "has_sales_record": has_sale,
                    "has_activity": has_any,
                    "token_machine_sales": _to_float(s_sales),
                    "cash_collected": _to_float(s_cash),
                    "upi_collected": _to_float(s_upi),
                    "total_collections": _to_float(s_coll),
                    "collection_difference": _to_float(s_diff),
                    "collection_status": s_status,
                    "total_expenses": _to_float(d_exp),
                    "expense_count": d_exp_count,
                    "total_wages": _to_float(d_wage),
                    "wage_count": d_wage_count,
                    "estimated_remaining": _to_float(d_rem),
                }
            )
        current += timedelta(days=1)

    total_collections = total_cash + total_upi
    total_difference = total_collections - total_sales
    estimated_remaining = total_collections - total_expenses - total_wages

    if days_with_sales == 0:
        overall_status = "no_record"
    elif total_difference == ZERO:
        overall_status = "match"
    else:
        overall_status = "below" if total_difference < ZERO else "above"

    return {
        "start_date": start_date.isoformat(),
        "end_date": end_date.isoformat(),
        "totals": {
            "token_machine_sales": _to_float(total_sales),
            "cash_collected": _to_float(total_cash),
            "upi_collected": _to_float(total_upi),
            "total_collections": _to_float(total_collections),
            "collection_difference": _to_float(total_difference),
            "collection_status": overall_status,
            "total_expenses": _to_float(total_expenses),
            "total_wages": _to_float(total_wages),
            "estimated_remaining": _to_float(estimated_remaining),
            "days_with_sales": days_with_sales,
            "days_matched": days_matched,
            "days_differed": days_differed,
            "expense_count": expenses_qs.count(),
            "wage_count": wages_qs.count(),
        },
        "days": daily_rows,
        "expenses_by_category": get_category_breakdown(expenses_qs),
        "wages_by_worker": get_worker_breakdown(wages_qs),
    }


def get_week_bounds(target_date: date) -> tuple[date, date]:
    start = target_date - timedelta(days=target_date.weekday())
    end = start + timedelta(days=6)
    return start, end


def get_month_bounds(year: int, month: int) -> tuple[date, date]:
    last_day = monthrange(year, month)[1]
    return date(year, month, 1), date(year, month, last_day)
