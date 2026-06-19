"""Order endpoints.

Core business rule lives here: placing an order validates available stock for
every line and atomically reduces it. If any line cannot be satisfied, the whole
order is rejected and nothing is written (the transaction is rolled back).

Concurrency: each product row is locked with SELECT ... FOR UPDATE before its
stock is checked and decremented, so two simultaneous orders cannot both read
the same stock level and oversell.
"""
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from .. import models, schemas
from ..database import get_db

router = APIRouter(prefix="/api/orders", tags=["orders"])


@router.get("", response_model=list[schemas.OrderOut])
def list_orders(db: Session = Depends(get_db)):
    return db.scalars(
        select(models.Order)
        .options(selectinload(models.Order.items))
        .order_by(models.Order.id.desc())
    ).all()


@router.get("/{order_id}", response_model=schemas.OrderOut)
def get_order(order_id: int, db: Session = Depends(get_db)):
    order = db.scalars(
        select(models.Order)
        .options(selectinload(models.Order.items))
        .where(models.Order.id == order_id)
    ).first()
    if order is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Order not found")
    return order


@router.post("", response_model=schemas.OrderOut, status_code=status.HTTP_201_CREATED)
def create_order(payload: schemas.OrderCreate, db: Session = Depends(get_db)):
    customer = db.get(models.Customer, payload.customer_id)
    if customer is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Customer not found")

    # Collapse duplicate product lines so a product is locked and checked once.
    wanted: dict[int, int] = {}
    for item in payload.items:
        wanted[item.product_id] = wanted.get(item.product_id, 0) + item.quantity

    order = models.Order(customer_id=customer.id, status="confirmed")
    db.add(order)
    db.flush()  # assign order.id without committing

    total = Decimal("0")
    for product_id, quantity in wanted.items():
        product = db.scalars(
            select(models.Product)
            .where(models.Product.id == product_id)
            .with_for_update()
        ).first()
        if product is None:
            db.rollback()
            raise HTTPException(
                status.HTTP_404_NOT_FOUND, f"Product {product_id} not found"
            )
        if product.stock_quantity < quantity:
            db.rollback()
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                f"Insufficient stock for '{product.name}' (SKU {product.sku}): "
                f"requested {quantity}, available {product.stock_quantity}",
            )

        product.stock_quantity -= quantity
        unit_price = Decimal(str(product.price))
        line_total = unit_price * quantity
        total += line_total
        db.add(
            models.OrderItem(
                order_id=order.id,
                product_id=product.id,
                quantity=quantity,
                unit_price=unit_price,
                line_total=line_total,
            )
        )

    order.total_amount = total
    db.commit()

    return get_order(order.id, db)
