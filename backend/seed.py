"""Optional: insert a few sample products and customers.

Run after the API/DB are up:
    python seed.py
Safe to skip; duplicates (same SKU/email) are ignored.
"""
from sqlalchemy.exc import IntegrityError

from app.database import Base, SessionLocal, engine
from app.models import Customer, Product

Base.metadata.create_all(bind=engine)

PRODUCTS = [
    dict(sku="SKU-001", name="Wireless Mouse", description="2.4GHz", price=799.00, stock_quantity=50),
    dict(sku="SKU-002", name="Mechanical Keyboard", description="Blue switches", price=2999.00, stock_quantity=20),
    dict(sku="SKU-003", name="USB-C Hub", description="7-in-1", price=1499.00, stock_quantity=5),
]

CUSTOMERS = [
    dict(name="Asha Rao", email="asha@example.com"),
    dict(name="Vikram Singh", email="vikram@example.com"),
]


def main() -> None:
    db = SessionLocal()
    try:
        for p in PRODUCTS:
            db.add(Product(**p))
            try:
                db.commit()
            except IntegrityError:
                db.rollback()
        for c in CUSTOMERS:
            db.add(Customer(**c))
            try:
                db.commit()
            except IntegrityError:
                db.rollback()
        print("Seed complete.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
