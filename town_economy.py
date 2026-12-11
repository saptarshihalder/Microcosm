"""Town tariffs, payments, and conserved money transfers."""

from __future__ import annotations

import copy


DEFAULT_RULES = {
    "rate_km": {"SL": 1, "3A": 3},
    "res_fee": {"SL": 20, "3A": 40},
    "flat_cancel": {"SL": 60, "3A": 180},
    "capacity": {"SL": 40, "3A": 16},
    "tiers": [[48, 0], [12, 25], [4, 50]],
    "senior_pct": 40,
    "upi_fail": 10,
    "slabs": [[100, 3], [300, 5], [None, 8]],
    "fixed": 50,
    "late_fee": 10,
    "due_days": 10,
    "ration_kg": 5,
    "aay_kg": 35,
    "msp": {"wheat": 2425, "paddy": 2300},
    "moisture_base": 12,
    "commission_pct": 2,
    "fd_rates": [6, 7, 8],
    "tax_rate": 3,
    "depr_pct": 1,
    "depr_cap": 30,
    "rebate_pct": 5,
    "rebate_days": 30,
}

MONEY_RULES = ("rate_km", "res_fee", "flat_cancel", "fixed", "late_fee", "msp", "tax_rate")


def scale_rules(r: dict, k: int) -> dict:
    q = copy.deepcopy(r)
    for key in MONEY_RULES:
        if isinstance(q[key], dict):
            q[key] = {a: v * k for a, v in q[key].items()}
        else:
            q[key] = q[key] * k
    q["slabs"] = [[cap, rate * k] for cap, rate in q["slabs"]]
    return q


def refund_amount(r: dict, cls: str, pax: int, fare: int, conc: int, hours: int) -> int:
    net = fare - conc
    flat = r["flat_cancel"][cls] * pax
    t = r["tiers"]
    if hours > t[0][0]:
        deduct = flat
    elif hours > t[1][0]:
        deduct = max(flat, net * t[1][1] // 100)
    elif hours > t[2][0]:
        deduct = max(flat, net * t[2][1] // 100)
    else:
        deduct = net
    return max(0, net - deduct)


def refund_pct_only(r: dict, cls: str, pax: int, fare: int, conc: int, hours: int) -> int:
    net = fare - conc
    t = r["tiers"]
    if hours > t[0][0]:
        return max(0, net - r["flat_cancel"][cls] * pax)
    if hours > t[1][0]:
        return net - net * t[1][1] // 100
    if hours > t[2][0]:
        return net - net * t[2][1] // 100
    return 0


def bill_amount(r: dict, units: int) -> int:
    total, prev = 0, 0
    for cap, rate in r["slabs"]:
        top = units if cap is None else min(units, cap)
        if top > prev:
            total += (top - prev) * rate
        if cap is None or units <= cap:
            break
        prev = cap
    return total + r["fixed"]


def payable_bill(r: dict, amount: int, due: int, pay_day: int) -> int:
    return amount + r["late_fee"] * max(0, pay_day - due)


def mandi_split(r: dict, qty: int, moisture: int, crop: str) -> tuple:
    kg = qty * 100
    excess = max(0, moisture - r["moisture_base"])
    kg = kg * (100 - excess) // 100
    gross = kg * r["msp"][crop] // 100
    comm = gross * r["commission_pct"] // 100
    return gross - comm, comm


def fd_amount(principal: int, rate: int, years: int) -> int:
    a = principal
    for _ in range(years):
        a = a * (100 + rate) // 100
    return a


def tax_payable(r: dict, area: int, age: int, notice: int, pay_day: int) -> int:
    base = area * r["tax_rate"]
    depr = min(r["depr_cap"], age * r["depr_pct"])
    amt = base * (100 - depr) // 100
    if pay_day - notice <= r["rebate_days"]:
        amt = amt * (100 - r["rebate_pct"]) // 100
    return amt


class Ledger:
    def __init__(self):
        self.bal: dict = {}
        self.total = 0

    def open(self, acct: str, amount: int):
        self.bal[acct] = amount
        self.total += amount

    def transfer(self, src: str, dst: str, amt: int):
        if amt < 0:
            raise ValueError("negative transfer")
        if self.bal[src] < amt:
            raise ValueError(f"insufficient funds in {src}")
        self.bal[src] -= amt
        self.bal[dst] += amt

    def conserved(self) -> bool:
        return sum(self.bal.values()) == self.total and all(v >= 0 for v in self.bal.values())
