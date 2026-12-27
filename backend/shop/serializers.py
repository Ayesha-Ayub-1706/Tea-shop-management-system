from decimal import Decimal

from rest_framework import serializers

from .models import DailySale, Expense, ShopSettings, WagePayment, Worker


class ShopSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = ShopSettings
        fields = [
            "id",
            "shop_name",
            "owner_name",
            "default_language",
            "currency_symbol",
            "updated_at",
        ]
        read_only_fields = ["id", "updated_at"]

    def validate_shop_name(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Shop name cannot be empty.")
        return value


class ExpenseSerializer(serializers.ModelSerializer):
    category_label = serializers.CharField(
        source="get_category_display", read_only=True
    )

    class Meta:
        model = Expense
        fields = [
            "id",
            "item_name",
            "category",
            "category_label",
            "amount",
            "date",
            "notes",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "category_label", "created_at", "updated_at"]

    def validate_item_name(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Item name is required.")
        return value

    def validate_amount(self, value):
        if value is None or value <= Decimal("0.00"):
            raise serializers.ValidationError("Amount must be greater than zero.")
        return value


class DailySaleSerializer(serializers.ModelSerializer):
    total_collections = serializers.SerializerMethodField()
    difference = serializers.SerializerMethodField()
    status = serializers.SerializerMethodField()

    class Meta:
        model = DailySale
        fields = [
            "id",
            "date",
            "token_machine_sales",
            "cash_collected",
            "upi_collected",
            "total_collections",
            "difference",
            "status",
            "notes",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "total_collections",
            "difference",
            "status",
            "created_at",
            "updated_at",
        ]
        extra_kwargs = {
            "date": {
                "validators": [],
            }
        }

    def get_total_collections(self, obj):
        return float(obj.total_collections)

    def get_difference(self, obj):
        return float(obj.difference)

    def get_status(self, obj):
        return obj.status

    def validate_token_machine_sales(self, value):
        if value is None or value < Decimal("0.00"):
            raise serializers.ValidationError(
                "Token machine sales cannot be negative."
            )
        return value

    def validate_cash_collected(self, value):
        if value is None or value < Decimal("0.00"):
            raise serializers.ValidationError("Cash collected cannot be negative.")
        return value

    def validate_upi_collected(self, value):
        if value is None or value < Decimal("0.00"):
            raise serializers.ValidationError("UPI collected cannot be negative.")
        return value

    def validate(self, attrs):
        date = attrs.get("date", getattr(self.instance, "date", None))
        if date:
            qs = DailySale.objects.filter(date=date)
            if self.instance:
                qs = qs.exclude(pk=self.instance.pk)
            existing = qs.first()
            if existing:
                raise serializers.ValidationError(
                    {
                        "date": f"A sales record already exists for {date}. Please edit the existing record instead.",
                        "existing_id": existing.id,
                    }
                )
        return attrs


class WorkerSerializer(serializers.ModelSerializer):
    total_paid = serializers.DecimalField(
        max_digits=12, decimal_places=2, read_only=True, default=Decimal("0.00")
    )
    payment_count = serializers.IntegerField(read_only=True, default=0)
    last_paid_date = serializers.DateField(read_only=True, allow_null=True, default=None)

    class Meta:
        model = Worker
        fields = [
            "id",
            "name",
            "phone",
            "role",
            "default_daily_wage",
            "is_active",
            "notes",
            "total_paid",
            "payment_count",
            "last_paid_date",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "total_paid",
            "payment_count",
            "last_paid_date",
            "created_at",
            "updated_at",
        ]

    def validate_name(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Worker name is required.")
        return value

    def validate_default_daily_wage(self, value):
        if value is not None and value < Decimal("0.00"):
            raise serializers.ValidationError("Daily wage cannot be negative.")
        return value


class WagePaymentSerializer(serializers.ModelSerializer):
    worker_name = serializers.CharField(source="worker.name", read_only=True)
    worker_role = serializers.CharField(source="worker.role", read_only=True)
    worker_is_active = serializers.BooleanField(
        source="worker.is_active", read_only=True
    )

    class Meta:
        model = WagePayment
        fields = [
            "id",
            "worker",
            "worker_name",
            "worker_role",
            "worker_is_active",
            "date",
            "amount",
            "notes",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "worker_name",
            "worker_role",
            "worker_is_active",
            "created_at",
            "updated_at",
        ]

    def validate_amount(self, value):
        if value is None or value <= Decimal("0.00"):
            raise serializers.ValidationError(
                "Wage amount must be greater than zero."
            )
        return value
