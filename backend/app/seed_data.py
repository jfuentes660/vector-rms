# ─────────────────────────────────────────────────────────
# Vector RMS — seed_data.py
# Author: J. Fuentes
# Created: 2026-06-14
# Last updated: 2026-06-19
# v5.1
#
# Sample org data for the Honeywell Datalink / CMF team.
# seed() is idempotent — safe to call on every startup.
# ─────────────────────────────────────────────────────────

"""
22 engineers across Phoenix, Brno, and Bangalore working on 4 Datalink
avionics programs. Skills cover the full Datalink stack:
  - Protocols: ATN, ACARS, ADS-B/C, CPDLC, ARINC 429/664, VDL Mode 2
  - Embedded: RTOS, DO-178C, ICD, Fault Analysis
  - Test/V&V: HIL, requirements verification, regression

Programs:
  B777X-8F   Boeing 777X Freighter Datalink Suite
  B787-BPv8  Boeing 787 Baseline Protocol v8 Upgrade
  EPIC-EPP   Core EPIC End-to-End Platform Program
  EMB-E2     Embraer E2 CMF Integration

Seed order matters:
  seed_rates() -> seed_sites() -> seed() -> seed_users()
Rate rows must exist before seed() tries to attach ResourceDemand rows.
Default credentials after seed: admin/admin, engineers use vector123.
"""

from datetime import date, timedelta
from sqlalchemy.orm import Session
from . import models

REFERENCE_DATE = date(2026, 6, 13)

# ---------------------------------------------------------------------------
# Skills  (name, category)
# ---------------------------------------------------------------------------

SKILLS = [
    # ── Datalink / Avionics Protocols ────────────────────────────────────────
    ("ATN Networking",              "Datalink Protocols"),
    ("ACARS",                       "Datalink Protocols"),
    ("ADS-B",                       "Datalink Protocols"),
    ("ADS-C",                       "Datalink Protocols"),
    ("CPDLC",                       "Datalink Protocols"),
    ("ARINC 429",                   "Datalink Protocols"),
    ("ARINC 664 / AFDX",           "Datalink Protocols"),
    ("SITA Messaging",              "Datalink Protocols"),
    ("VDL Mode 2",                  "Datalink Protocols"),
    ("UHF/VHF Radio Systems",       "Datalink Protocols"),
    ("FANS 1/A",                    "Datalink Protocols"),
    ("SATCOM / HF Datalink",        "Datalink Protocols"),

    # ── Embedded / Computer Engineering ──────────────────────────────────────
    ("RTOS (VxWorks/INTEGRITY)",    "Embedded Systems"),
    ("Interrupt Handling",          "Embedded Systems"),
    ("Memory Management",           "Embedded Systems"),
    ("Device Driver Development",   "Embedded Systems"),
    ("C / C++ Embedded",            "Embedded Systems"),
    ("DO-178C Compliance",          "Embedded Systems"),
    ("BSP & Board Bring-Up",        "Embedded Systems"),
    ("Protocol Stack Implementation", "Embedded Systems"),

    # ── Systems Engineering ───────────────────────────────────────────────────
    ("System Requirements (SRS/IRS)", "Systems Engineering"),
    ("Interface Control (ICD/IDD)",   "Systems Engineering"),
    ("Safety & Fault Analysis (FHA/FMEA)", "Systems Engineering"),
    ("Systems Architecture",          "Systems Engineering"),
    ("Model-Based SE (MBSE/SysML)",   "Systems Engineering"),

    # ── Test & V&V ────────────────────────────────────────────────────────────
    ("Requirements Verification",   "Test & V&V"),
    ("HIL / Bench Testing",         "Test & V&V"),
    ("Regression & CI Testing",     "Test & V&V"),
    ("DO-178C Test Procedures",     "Test & V&V"),
    ("Flight Deck Integration Testing", "Test & V&V"),

    # ── Program / Cross-discipline ───────────────────────────────────────────
    ("Project Controls",            "Program Management"),
]

# ---------------------------------------------------------------------------
# Engineering Types / Rates
# ---------------------------------------------------------------------------

ENGINEERING_RATES = [
    ("Software Engineer I",          85.0,  "0-3 yrs, embedded/datalink software"),
    ("Software Engineer II",        120.0,  "3-7 yrs, embedded/datalink software"),
    ("Sr. Software Engineer",       160.0,  "7-12 yrs, embedded/datalink software"),
    ("Staff Software Engineer",     195.0,  "12+ yrs, technical lead"),
    ("Systems Engineer I",           90.0,  "0-3 yrs, avionics systems"),
    ("Systems Engineer II",         125.0,  "3-7 yrs, avionics systems"),
    ("Sr. Systems Engineer",        165.0,  "7-12 yrs, avionics systems"),
    ("Principal Systems Engineer",  210.0,  "Distinguished systems contributor"),
    ("V&V Engineer I",               80.0,  "0-3 yrs, test/verification"),
    ("V&V Engineer II",             115.0,  "3-7 yrs, test/verification"),
    ("Sr. V&V Engineer",            155.0,  "7-12 yrs, test/verification"),
    ("Engineering Manager",         180.0,  "People manager / tech lead"),
    ("Sr. Engineering Manager",     220.0,  "Senior engineering manager"),
    ("Director of Engineering",     260.0,  "Director-level leadership"),
]

# ---------------------------------------------------------------------------
# Sites
# ---------------------------------------------------------------------------

INITIAL_SITES = [
    ("Phoenix, AZ",      "PHX", "United States"),
    ("Brno, CZ",         "BRN", "Czech Republic"),
    ("Bangalore, India", "BLR", "India"),
    ("Redmond, WA",      "RDM", "United States"),
]

# ---------------------------------------------------------------------------
# Resources
#
# 22 engineers: 1 Director → 3 Managers (SW, Systems, V&V) → 18 ICs
# Realistic Honeywell Datalink org spread across Phoenix, Brno, and Bangalore.
# ---------------------------------------------------------------------------

RESOURCES = [
    # ── Leadership ────────────────────────────────────────────────────────────
    {
        "name": "David Reyes", "title": "Director of Engineering",
        "department": "CMF Engineering Leadership",
        "location": "Phoenix, AZ", "years_experience": 24,
        "capacity": 40, "initials": "DR", "color": "#6B7686",
        "manager": None,
        "skills": [("Project Controls", 4), ("Systems Architecture", 3)],
    },

    # ── Software Engineering Manager ─────────────────────────────────────────
    {
        "name": "Karen Liu", "title": "Sr. Engineering Manager",
        "department": "Software Engineering",
        "location": "Phoenix, AZ", "years_experience": 18,
        "capacity": 40, "initials": "KL", "color": "#3FA0D6",
        "manager": "David Reyes",
        "skills": [("C / C++ Embedded", 5), ("DO-178C Compliance", 4), ("RTOS (VxWorks/INTEGRITY)", 4)],
    },

    # ── Systems Engineering Manager ───────────────────────────────────────────
    {
        "name": "Marcus Webb", "title": "Engineering Manager",
        "department": "Systems Engineering",
        "location": "Phoenix, AZ", "years_experience": 16,
        "capacity": 40, "initials": "MW", "color": "#27C28A",
        "manager": "David Reyes",
        "skills": [("Systems Architecture", 5), ("System Requirements (SRS/IRS)", 5), ("Safety & Fault Analysis (FHA/FMEA)", 3)],
    },

    # ── V&V / Test Manager ────────────────────────────────────────────────────
    {
        "name": "Sandra Okafor", "title": "Engineering Manager",
        "department": "Test & V&V",
        "location": "Phoenix, AZ", "years_experience": 15,
        "capacity": 40, "initials": "SO", "color": "#E0A23E",
        "manager": "David Reyes",
        "skills": [("Requirements Verification", 5), ("DO-178C Test Procedures", 5), ("HIL / Bench Testing", 4)],
    },

    # ── Software Engineers ────────────────────────────────────────────────────
    {
        "name": "Tomáš Novák", "title": "Sr. Software Engineer",
        "department": "Software Engineering",
        "location": "Brno, CZ", "years_experience": 11,
        "capacity": 40, "initials": "TN", "color": "#3FA0D6",
        "manager": "Karen Liu",
        "skills": [("ACARS", 5), ("VDL Mode 2", 4), ("C / C++ Embedded", 5), ("RTOS (VxWorks/INTEGRITY)", 4)],
    },
    {
        "name": "Priya Nair", "title": "Sr. Software Engineer",
        "department": "Software Engineering",
        "location": "Bangalore, India", "years_experience": 9,
        "capacity": 40, "initials": "PN", "color": "#3FA0D6",
        "manager": "Karen Liu",
        "skills": [("ATN Networking", 5), ("CPDLC", 5), ("Protocol Stack Implementation", 4)],
    },
    {
        "name": "Jake Hoffman", "title": "Software Engineer II",
        "department": "Software Engineering",
        "location": "Phoenix, AZ", "years_experience": 6,
        "capacity": 40, "initials": "JH", "color": "#3FA0D6",
        "manager": "Karen Liu",
        "skills": [("ADS-B", 4), ("ADS-C", 4), ("C / C++ Embedded", 4)],
    },
    {
        "name": "Radek Dvorak", "title": "Software Engineer II",
        "department": "Software Engineering",
        "location": "Brno, CZ", "years_experience": 5,
        "capacity": 40, "initials": "RD", "color": "#3FA0D6",
        "manager": "Karen Liu",
        "skills": [("ARINC 429", 4), ("ARINC 664 / AFDX", 3), ("Device Driver Development", 4), ("BSP & Board Bring-Up", 3)],
    },
    {
        "name": "Arjun Sharma", "title": "Software Engineer I",
        "department": "Software Engineering",
        "location": "Bangalore, India", "years_experience": 2,
        "capacity": 40, "initials": "AS", "color": "#3FA0D6",
        "manager": "Karen Liu",
        "skills": [("C / C++ Embedded", 3), ("Interrupt Handling", 3), ("Memory Management", 2)],
    },
    {
        "name": "Lucie Bernard", "title": "Staff Software Engineer",
        "department": "Software Engineering",
        "location": "Brno, CZ", "years_experience": 14,
        "capacity": 40, "initials": "LB", "color": "#9D7BD8",
        "manager": "Karen Liu",
        "skills": [("FANS 1/A", 5), ("SATCOM / HF Datalink", 5), ("DO-178C Compliance", 5), ("Protocol Stack Implementation", 5)],
    },
    {
        "name": "Derek Santos", "title": "Software Engineer II",
        "department": "Software Engineering",
        "location": "Phoenix, AZ", "years_experience": 7,
        "capacity": 40, "initials": "DS", "color": "#3FA0D6",
        "manager": "Karen Liu",
        "skills": [("SITA Messaging", 4), ("UHF/VHF Radio Systems", 3), ("C / C++ Embedded", 4)],
    },
    {
        "name": "Mei Zhang", "title": "Software Engineer II",
        "department": "Software Engineering",
        "location": "Bangalore, India", "years_experience": 6,
        "capacity": 40, "initials": "MZ", "color": "#3FA0D6",
        "manager": "Karen Liu",
        "skills": [("RTOS (VxWorks/INTEGRITY)", 4), ("Memory Management", 4), ("Interrupt Handling", 4), ("Device Driver Development", 3)],
    },

    # ── Systems Engineers ─────────────────────────────────────────────────────
    {
        "name": "Rachel Kim", "title": "Principal Systems Engineer",
        "department": "Systems Engineering",
        "location": "Phoenix, AZ", "years_experience": 19,
        "capacity": 40, "initials": "RK", "color": "#27C28A",
        "manager": "Marcus Webb",
        "skills": [("Systems Architecture", 5), ("System Requirements (SRS/IRS)", 5),
                   ("Interface Control (ICD/IDD)", 5), ("Safety & Fault Analysis (FHA/FMEA)", 5)],
    },
    {
        "name": "Pavel Horak", "title": "Sr. Systems Engineer",
        "department": "Systems Engineering",
        "location": "Brno, CZ", "years_experience": 12,
        "capacity": 40, "initials": "PH", "color": "#27C28A",
        "manager": "Marcus Webb",
        "skills": [("ATN Networking", 4), ("CPDLC", 4), ("System Requirements (SRS/IRS)", 4),
                   ("Model-Based SE (MBSE/SysML)", 3)],
    },
    {
        "name": "Anita Patel", "title": "Systems Engineer II",
        "department": "Systems Engineering",
        "location": "Bangalore, India", "years_experience": 5,
        "capacity": 40, "initials": "AP", "color": "#27C28A",
        "manager": "Marcus Webb",
        "skills": [("Interface Control (ICD/IDD)", 4), ("ARINC 429", 3),
                   ("System Requirements (SRS/IRS)", 3)],
    },
    {
        "name": "Chris Alderman", "title": "Systems Engineer II",
        "department": "Systems Engineering",
        "location": "Phoenix, AZ", "years_experience": 6,
        "capacity": 40, "initials": "CA", "color": "#27C28A",
        "manager": "Marcus Webb",
        "skills": [("Safety & Fault Analysis (FHA/FMEA)", 4), ("Systems Architecture", 3),
                   ("ADS-B", 3), ("ADS-C", 3)],
    },

    # ── V&V / Test Engineers ──────────────────────────────────────────────────
    {
        "name": "Ingrid Larsen", "title": "Sr. V&V Engineer",
        "department": "Test & V&V",
        "location": "Brno, CZ", "years_experience": 10,
        "capacity": 40, "initials": "IL", "color": "#E2584A",
        "manager": "Sandra Okafor",
        "skills": [("HIL / Bench Testing", 5), ("Requirements Verification", 5),
                   ("DO-178C Test Procedures", 4), ("ACARS", 3)],
    },
    {
        "name": "Tony Nguyen", "title": "V&V Engineer II",
        "department": "Test & V&V",
        "location": "Phoenix, AZ", "years_experience": 5,
        "capacity": 40, "initials": "TNG", "color": "#E2584A",
        "manager": "Sandra Okafor",
        "skills": [("Regression & CI Testing", 4), ("Requirements Verification", 4),
                   ("ADS-B", 3), ("CPDLC", 3)],
    },
    {
        "name": "Sanjana Rao", "title": "V&V Engineer II",
        "department": "Test & V&V",
        "location": "Bangalore, India", "years_experience": 4,
        "capacity": 40, "initials": "SR", "color": "#E2584A",
        "manager": "Sandra Okafor",
        "skills": [("DO-178C Test Procedures", 4), ("Regression & CI Testing", 3),
                   ("ATN Networking", 3)],
    },
    {
        "name": "Ben Hartley", "title": "V&V Engineer I",
        "department": "Test & V&V",
        "location": "Phoenix, AZ", "years_experience": 2,
        "capacity": 40, "initials": "BH", "color": "#E2584A",
        "manager": "Sandra Okafor",
        "skills": [("Requirements Verification", 3), ("HIL / Bench Testing", 2),
                   ("Flight Deck Integration Testing", 2)],
    },
    {
        "name": "Zoe Harrington", "title": "Sr. V&V Engineer",
        "department": "Test & V&V",
        "location": "Phoenix, AZ", "years_experience": 11,
        "capacity": 40, "initials": "ZH", "color": "#E2584A",
        "manager": "Sandra Okafor",
        "skills": [("Flight Deck Integration Testing", 5), ("HIL / Bench Testing", 5),
                   ("DO-178C Test Procedures", 5), ("FANS 1/A", 4)],
    },
    {
        "name": "Ondrej Blaha", "title": "V&V Engineer II",
        "department": "Test & V&V",
        "location": "Brno, CZ", "years_experience": 6,
        "capacity": 40, "initials": "OB", "color": "#E2584A",
        "manager": "Sandra Okafor",
        "skills": [("Regression & CI Testing", 4), ("HIL / Bench Testing", 4),
                   ("ARINC 664 / AFDX", 3)],
    },
]

# ---------------------------------------------------------------------------
# Programs  (code, keycode, name, description, status, health, start, end,
#            budget, pm_name)
# ---------------------------------------------------------------------------

PROGRAMS = [
    (
        "B777X-8F",
        "HON-DAT-2023-0047",
        "Boeing 777X-8F Datalink Suite",
        "Full CMF datalink suite for the 777X-8 Freighter variant: ACARS, CPDLC, "
        "ADS-B/C, ATN B2 compliance, and VDL Mode 2 RF layer. DO-178C DAL B throughout.",
        "Active", "green",
        date(2023, 6, 1), date(2027, 9, 30),
        18_500_000.0, "David Reyes",
    ),
    (
        "B787-BPv8",
        "HON-DAT-2024-0012",
        "Boeing 787 Baseline Protocol v8",
        "Upgrade of the 787 CMF baseline protocol stack to v8: adds FANS 1/A+, "
        "ADS-C Expanded, and SATCOM datalink. Retroactively qualifies three STC packages.",
        "Active", "yellow",
        date(2024, 1, 15), date(2026, 12, 31),
        9_200_000.0, "Karen Liu",
    ),
    (
        "EPIC-EPP",
        "HON-DAT-2022-0089",
        "Core EPIC End-to-End Platform Program",
        "Next-generation reusable CMF platform on INTEGRITY RTOS: common protocol engine, "
        "ARINC 664 backplane, and hardware-abstraction layer targeting all future programs.",
        "Active", "green",
        date(2022, 3, 1), date(2027, 6, 30),
        32_000_000.0, "Marcus Webb",
    ),
    (
        "EMB-E2",
        "HON-DAT-2025-0003",
        "Embraer E2 CMF Integration",
        "Porting of the Honeywell CMF stack to the Embraer E175-E2 / E190-E2 / E195-E2 "
        "platform. New ARINC 429 bus driver, UHF/VHF modem integration, and SITA-DL messaging.",
        "Planning", "green",
        date(2025, 4, 1), date(2028, 3, 31),
        12_800_000.0, "Sandra Okafor",
    ),
]

# ---------------------------------------------------------------------------
# WBS Specs
# Each leaf node:  {"code", "name", "budget", "pct_complete", "demands": [(skill, hrs/wk)]}
# Parent nodes:    {"code", "name", "children": [...]}   budget/pct rolled up from children
# ---------------------------------------------------------------------------

WBS_SPECS = {

    # ── B777X-8F ──────────────────────────────────────────────────────────────
    "B777X-8F": [
        {"code": "1.1", "name": "Systems Engineering & Architecture", "children": [
            {"code": "1.1.1", "name": "System Requirements & ICD",
             "budget": 1_200_000, "pct_complete": 80,
             "demands": [("System Requirements (SRS/IRS)", 20, "Sr. Systems Engineer"),
                         ("Interface Control (ICD/IDD)", 16, "Systems Engineer II")]},
            {"code": "1.1.2", "name": "Safety & Fault Analysis",
             "budget": 800_000, "pct_complete": 70,
             "demands": [("Safety & Fault Analysis (FHA/FMEA)", 16, "Sr. Systems Engineer"),
                         ("Systems Architecture", 8, "Principal Systems Engineer")]},
        ]},
        {"code": "1.2", "name": "CMF Software", "children": [
            {"code": "1.2.1", "name": "ACARS / VDL Mode 2 Stack",
             "budget": 2_800_000, "pct_complete": 60,
             "demands": [("ACARS", 32, "Sr. Software Engineer"),
                         ("VDL Mode 2", 24, "Sr. Software Engineer"),
                         ("C / C++ Embedded", 16, "Software Engineer II"),
                         ("DO-178C Compliance", 8, "Software Engineer II")]},
            {"code": "1.2.2", "name": "ATN / CPDLC Protocol Engine",
             "budget": 2_400_000, "pct_complete": 45,
             "demands": [("ATN Networking", 24, "Sr. Software Engineer"),
                         ("CPDLC", 24, "Sr. Software Engineer"),
                         ("Protocol Stack Implementation", 16, "Software Engineer II"),
                         ("RTOS (VxWorks/INTEGRITY)", 8, "Software Engineer II")]},
            {"code": "1.2.3", "name": "ADS-B / ADS-C Module",
             "budget": 1_600_000, "pct_complete": 55,
             "demands": [("ADS-B", 20, "Software Engineer II"),
                         ("ADS-C", 16, "Software Engineer II"),
                         ("C / C++ Embedded", 12, "Software Engineer I")]},
            {"code": "1.2.4", "name": "ARINC 429 / 664 Bus Drivers",
             "budget": 1_200_000, "pct_complete": 75,
             "demands": [("ARINC 429", 16, "Software Engineer II"),
                         ("ARINC 664 / AFDX", 12, "Software Engineer II"),
                         ("Device Driver Development", 16, "Sr. Software Engineer"),
                         ("BSP & Board Bring-Up", 8, "Software Engineer I")]},
        ]},
        {"code": "1.3", "name": "Test & V&V", "children": [
            {"code": "1.3.1", "name": "HIL Rig Development",
             "budget": 1_400_000, "pct_complete": 50,
             "demands": [("HIL / Bench Testing", 24, "Sr. V&V Engineer"),
                         ("ACARS", 12, "V&V Engineer II"),
                         ("ADS-B", 8, "V&V Engineer II")]},
            {"code": "1.3.2", "name": "Requirements Verification Campaign",
             "budget": 1_800_000, "pct_complete": 35,
             "demands": [("Requirements Verification", 32, "Sr. V&V Engineer"),
                         ("DO-178C Test Procedures", 24, "V&V Engineer II"),
                         ("Regression & CI Testing", 16, "V&V Engineer I")]},
            {"code": "1.3.3", "name": "Flight Deck Integration",
             "budget": 900_000, "pct_complete": 20,
             "demands": [("Flight Deck Integration Testing", 20, "Sr. V&V Engineer"),
                         ("CPDLC", 8, "V&V Engineer II")]},
        ]},
    ],

    # ── B787-BPv8 ─────────────────────────────────────────────────────────────
    "B787-BPv8": [
        {"code": "2.1", "name": "Systems", "children": [
            {"code": "2.1.1", "name": "BPv8 Delta Requirements",
             "budget": 600_000, "pct_complete": 90,
             "demands": [("System Requirements (SRS/IRS)", 16, "Sr. Systems Engineer"),
                         ("Interface Control (ICD/IDD)", 12, "Systems Engineer II")]},
            {"code": "2.1.2", "name": "FANS 1/A+ Architecture",
             "budget": 500_000, "pct_complete": 85,
             "demands": [("Systems Architecture", 12, "Principal Systems Engineer"),
                         ("FANS 1/A", 16, "Sr. Systems Engineer")]},
        ]},
        {"code": "2.2", "name": "Software", "children": [
            {"code": "2.2.1", "name": "FANS 1/A+ Stack Update",
             "budget": 1_800_000, "pct_complete": 70,
             "demands": [("FANS 1/A", 32, "Staff Software Engineer"),
                         ("CPDLC", 16, "Sr. Software Engineer"),
                         ("DO-178C Compliance", 12, "Software Engineer II")]},
            {"code": "2.2.2", "name": "ADS-C Expanded",
             "budget": 1_200_000, "pct_complete": 55,
             "demands": [("ADS-C", 24, "Sr. Software Engineer"),
                         ("ATN Networking", 16, "Sr. Software Engineer"),
                         ("C / C++ Embedded", 12, "Software Engineer II")]},
            {"code": "2.2.3", "name": "SATCOM Datalink Module",
             "budget": 1_400_000, "pct_complete": 40,
             "demands": [("SATCOM / HF Datalink", 24, "Staff Software Engineer"),
                         ("Protocol Stack Implementation", 16, "Sr. Software Engineer"),
                         ("RTOS (VxWorks/INTEGRITY)", 8, "Software Engineer II")]},
        ]},
        {"code": "2.3", "name": "V&V", "children": [
            {"code": "2.3.1", "name": "Regression & Certification Test",
             "budget": 1_600_000, "pct_complete": 50,
             "demands": [("Regression & CI Testing", 24, "Sr. V&V Engineer"),
                         ("DO-178C Test Procedures", 24, "V&V Engineer II"),
                         ("Requirements Verification", 16, "V&V Engineer II")]},
            {"code": "2.3.2", "name": "STC Datapack Verification",
             "budget": 900_000, "pct_complete": 30,
             "demands": [("Flight Deck Integration Testing", 16, "Sr. V&V Engineer"),
                         ("HIL / Bench Testing", 12, "V&V Engineer II")]},
        ]},
    ],

    # ── EPIC-EPP ──────────────────────────────────────────────────────────────
    "EPIC-EPP": [
        {"code": "3.1", "name": "Platform Architecture", "children": [
            {"code": "3.1.1", "name": "MBSE Architecture Model",
             "budget": 2_000_000, "pct_complete": 65,
             "demands": [("Model-Based SE (MBSE/SysML)", 24, "Principal Systems Engineer"),
                         ("Systems Architecture", 20, "Sr. Systems Engineer"),
                         ("System Requirements (SRS/IRS)", 16, "Sr. Systems Engineer")]},
            {"code": "3.1.2", "name": "Safety Architecture & FHA",
             "budget": 1_500_000, "pct_complete": 70,
             "demands": [("Safety & Fault Analysis (FHA/FMEA)", 20, "Sr. Systems Engineer"),
                         ("Interface Control (ICD/IDD)", 16, "Systems Engineer II")]},
        ]},
        {"code": "3.2", "name": "Common Protocol Engine (CPE)", "children": [
            {"code": "3.2.1", "name": "INTEGRITY RTOS BSP",
             "budget": 3_000_000, "pct_complete": 55,
             "demands": [("RTOS (VxWorks/INTEGRITY)", 32, "Staff Software Engineer"),
                         ("BSP & Board Bring-Up", 24, "Sr. Software Engineer"),
                         ("Memory Management", 16, "Software Engineer II"),
                         ("Interrupt Handling", 12, "Software Engineer II")]},
            {"code": "3.2.2", "name": "ARINC 664 Backplane Driver",
             "budget": 2_500_000, "pct_complete": 50,
             "demands": [("ARINC 664 / AFDX", 24, "Sr. Software Engineer"),
                         ("Device Driver Development", 20, "Software Engineer II"),
                         ("C / C++ Embedded", 16, "Software Engineer II")]},
            {"code": "3.2.3", "name": "Datalink Protocol Abstraction Layer",
             "budget": 3_500_000, "pct_complete": 40,
             "demands": [("Protocol Stack Implementation", 32, "Staff Software Engineer"),
                         ("ACARS", 16, "Sr. Software Engineer"),
                         ("ATN Networking", 16, "Sr. Software Engineer"),
                         ("DO-178C Compliance", 16, "Software Engineer II")]},
        ]},
        {"code": "3.3", "name": "Hardware Abstraction Layer (HAL)", "children": [
            {"code": "3.3.1", "name": "ARINC 429 HAL",
             "budget": 1_800_000, "pct_complete": 60,
             "demands": [("ARINC 429", 20, "Sr. Software Engineer"),
                         ("Device Driver Development", 20, "Software Engineer II"),
                         ("C / C++ Embedded", 16, "Software Engineer II")]},
            {"code": "3.3.2", "name": "UHF/VHF Modem HAL",
             "budget": 1_700_000, "pct_complete": 45,
             "demands": [("UHF/VHF Radio Systems", 20, "Sr. Software Engineer"),
                         ("BSP & Board Bring-Up", 16, "Software Engineer II"),
                         ("Device Driver Development", 12, "Software Engineer I")]},
        ]},
        {"code": "3.4", "name": "Platform V&V", "children": [
            {"code": "3.4.1", "name": "Platform HIL Suite",
             "budget": 2_500_000, "pct_complete": 40,
             "demands": [("HIL / Bench Testing", 32, "Sr. V&V Engineer"),
                         ("Regression & CI Testing", 24, "V&V Engineer II"),
                         ("DO-178C Test Procedures", 20, "V&V Engineer II")]},
            {"code": "3.4.2", "name": "Qualification Test Campaign",
             "budget": 2_000_000, "pct_complete": 25,
             "demands": [("Requirements Verification", 32, "Sr. V&V Engineer"),
                         ("Flight Deck Integration Testing", 16, "Sr. V&V Engineer"),
                         ("DO-178C Test Procedures", 16, "V&V Engineer II")]},
        ]},
    ],

    # ── EMB-E2 ────────────────────────────────────────────────────────────────
    "EMB-E2": [
        {"code": "4.1", "name": "Systems Engineering", "children": [
            {"code": "4.1.1", "name": "E2 CMF System Requirements",
             "budget": 700_000, "pct_complete": 40,
             "demands": [("System Requirements (SRS/IRS)", 20, "Sr. Systems Engineer"),
                         ("Interface Control (ICD/IDD)", 16, "Systems Engineer II"),
                         ("Systems Architecture", 12, "Sr. Systems Engineer")]},
            {"code": "4.1.2", "name": "Safety Assessment",
             "budget": 500_000, "pct_complete": 30,
             "demands": [("Safety & Fault Analysis (FHA/FMEA)", 16, "Sr. Systems Engineer")]},
        ]},
        {"code": "4.2", "name": "Software Porting", "children": [
            {"code": "4.2.1", "name": "ARINC 429 New Bus Driver",
             "budget": 1_600_000, "pct_complete": 25,
             "demands": [("ARINC 429", 24, "Sr. Software Engineer"),
                         ("Device Driver Development", 20, "Software Engineer II"),
                         ("BSP & Board Bring-Up", 16, "Software Engineer II"),
                         ("C / C++ Embedded", 16, "Software Engineer I")]},
            {"code": "4.2.2", "name": "UHF/VHF Modem Integration",
             "budget": 1_400_000, "pct_complete": 15,
             "demands": [("UHF/VHF Radio Systems", 24, "Sr. Software Engineer"),
                         ("C / C++ Embedded", 16, "Software Engineer II"),
                         ("RTOS (VxWorks/INTEGRITY)", 12, "Software Engineer II")]},
            {"code": "4.2.3", "name": "SITA Datalink Messaging",
             "budget": 1_200_000, "pct_complete": 10,
             "demands": [("SITA Messaging", 24, "Sr. Software Engineer"),
                         ("Protocol Stack Implementation", 20, "Software Engineer II"),
                         ("DO-178C Compliance", 8, "Software Engineer I")]},
        ]},
        {"code": "4.3", "name": "V&V", "children": [
            {"code": "4.3.1", "name": "E2 HIL Bench Setup",
             "budget": 900_000, "pct_complete": 10,
             "demands": [("HIL / Bench Testing", 20, "Sr. V&V Engineer"),
                         ("ARINC 429", 12, "V&V Engineer II")]},
            {"code": "4.3.2", "name": "Initial Verification Campaign",
             "budget": 1_200_000, "pct_complete": 5,
             "demands": [("Requirements Verification", 24, "V&V Engineer II"),
                         ("DO-178C Test Procedures", 16, "V&V Engineer II"),
                         ("Regression & CI Testing", 12, "V&V Engineer I")]},
        ]},
    ],
}

# ---------------------------------------------------------------------------
# Assignments  (resource_name, program_code, wbs_code, allocation_pct, role)
#
# Designed to produce a realistic spread:
#   - A few engineers over-allocated (>100%) — cross-program, high demand
#   - Several at-risk (85-100%)
#   - Most in healthy range (40-80%)
#   - One engineer lightly assigned to surface on dashboard
#   - EMB-E2 intentionally under-staffed (it's Planning phase)
# ---------------------------------------------------------------------------

ASSIGN_START = date(2025, 1, 1)
ASSIGN_END   = date(2027, 9, 30)

ASSIGNMENTS = [
    # ── B777X-8F assignments ──────────────────────────────────────────────────
    ("Tomáš Novák",   "B777X-8F", "1.2.1", 70, "ACARS/VDL SW Lead"),
    ("Priya Nair",    "B777X-8F", "1.2.2", 80, "ATN/CPDLC SW Lead"),
    ("Jake Hoffman",  "B777X-8F", "1.2.3", 60, "ADS-B/C Developer"),
    ("Radek Dvorak",  "B777X-8F", "1.2.4", 60, "Bus Driver Developer"),
    ("Rachel Kim",    "B777X-8F", "1.1.1", 40, "Systems Lead"),
    ("Pavel Horak",   "B777X-8F", "1.1.2", 50, "Safety Engineer"),
    ("Ingrid Larsen", "B777X-8F", "1.3.1", 50, "HIL Lead"),
    ("Tony Nguyen",   "B777X-8F", "1.3.2", 60, "V&V Engineer"),
    ("Zoe Harrington","B777X-8F", "1.3.3", 50, "Flight Deck Integration Lead"),

    # ── B787-BPv8 assignments ─────────────────────────────────────────────────
    ("Lucie Bernard", "B787-BPv8", "2.2.1", 60, "FANS 1/A+ Lead"),
    ("Priya Nair",    "B787-BPv8", "2.2.2", 30, "ADS-C Developer"),   # +30 → Priya at 110% (over)
    ("Derek Santos",  "B787-BPv8", "2.2.3", 50, "SATCOM Developer"),
    ("Rachel Kim",    "B787-BPv8", "2.1.1", 30, "Requirements Lead"),  # +30 → Rachel at 70%
    ("Anita Patel",   "B787-BPv8", "2.1.2", 40, "FANS Architecture"),
    ("Ingrid Larsen", "B787-BPv8", "2.3.1", 40, "Regression Lead"),   # +40 → Ingrid at 90% (at-risk)
    ("Sanjana Rao",   "B787-BPv8", "2.3.2", 50, "Cert Test Engineer"),

    # ── EPIC-EPP assignments ──────────────────────────────────────────────────
    ("Marcus Webb",   "EPIC-EPP", "3.1.1", 30, "Architecture Review"),
    ("Rachel Kim",    "EPIC-EPP", "3.1.2", 30, "Safety Lead"),         # Rachel now at 100% (at-risk)
    ("Mei Zhang",     "EPIC-EPP", "3.2.1", 80, "RTOS/BSP Lead"),
    ("Lucie Bernard", "EPIC-EPP", "3.2.3", 40, "Protocol Engine Lead"),# +40 → Lucie at 100%
    ("Radek Dvorak",  "EPIC-EPP", "3.3.1", 40, "ARINC HAL Developer"), # +40 → Radek at 100%
    ("Derek Santos",  "EPIC-EPP", "3.3.2", 50, "UHF/VHF HAL Developer"),# +50 → Derek at 100%
    ("Zoe Harrington","EPIC-EPP", "3.4.1", 50, "HIL Suite Lead"),      # +50 → Zoe at 100%
    ("Ondrej Blaha",  "EPIC-EPP", "3.4.1", 60, "HIL Developer"),
    ("Tony Nguyen",   "EPIC-EPP", "3.4.2", 40, "Qual Test Engineer"),  # Tony at 100%

    # ── EMB-E2 assignments (lightly staffed — Planning phase) ─────────────────
    ("Anita Patel",   "EMB-E2", "4.1.1", 40, "SE Lead"),
    ("Chris Alderman","EMB-E2", "4.1.2", 50, "Safety Analyst"),
    ("Arjun Sharma",  "EMB-E2", "4.2.1", 50, "Bus Driver Dev"),
    ("Ben Hartley",   "EMB-E2", "4.3.1", 60, "HIL Setup Engineer"),
    # Note: 4.2.2, 4.2.3, 4.3.2 intentionally unstaffed → shows gaps in dashboard
]

# ---------------------------------------------------------------------------
# Helper functions (unchanged from original)
# ---------------------------------------------------------------------------


# ---------------------------------------------------------------------------
# Milestones per program  (program_code, category, parent_ref, name,
#                          baseline_date, margin_days, status,
#                          budget_forecast, pct_complete_actual, budget_actual)
#
# parent_ref: None for CAT-1; name of the CAT-1 for CAT-2; name of CAT-2 for CAT-3
# margin_days: working days added to baseline to compute scheduled_date
# ---------------------------------------------------------------------------

MILESTONES = [
    # ── B777X-8F ─────────────────────────────────────────────────────────────
    # CAT-1 Key Decisions
    ("B777X-8F", 1, None, "PDR — Preliminary Design Review",
     date(2023, 11, 1), 5, "Complete", 1_200_000, 100.0, 1_150_000),
    ("B777X-8F", 1, None, "CDR — Critical Design Review",
     date(2025, 2, 3), 10, "Complete", 2_800_000, 100.0, 2_950_000),
    ("B777X-8F", 1, None, "SIL — Software Integration Lab",
     date(2026, 3, 2), 10, "At Risk", 3_500_000, 65.0, 2_100_000),
    ("B777X-8F", 1, None, "FAT — Factory Acceptance Test",
     date(2027, 1, 4), 15, "Planned", 4_200_000, 0.0, 0),
    # CAT-2 under PDR
    ("B777X-8F", 2, "PDR — Preliminary Design Review", "Systems Req Baseline",
     date(2023, 9, 18), 3, "Complete", 400_000, 100.0, 385_000),
    ("B777X-8F", 2, "PDR — Preliminary Design Review", "ICD Freeze",
     date(2023, 10, 2), 5, "Complete", 300_000, 100.0, 310_000),
    # CAT-2 under CDR
    ("B777X-8F", 2, "CDR — Critical Design Review", "ACARS Stack Code Complete",
     date(2024, 9, 2), 10, "Complete", 900_000, 100.0, 920_000),
    ("B777X-8F", 2, "CDR — Critical Design Review", "ATN/CPDLC Integration Complete",
     date(2025, 1, 6), 5, "Complete", 800_000, 100.0, 780_000),
    # CAT-2 under SIL
    ("B777X-8F", 2, "SIL — Software Integration Lab", "HIL Rig Online",
     date(2025, 10, 1), 10, "Complete", 600_000, 100.0, 590_000),
    ("B777X-8F", 2, "SIL — Software Integration Lab", "Regression Suite Pass",
     date(2026, 5, 4), 10, "At Risk", 900_000, 40.0, 300_000),
    # CAT-3 under ACARS Stack
    ("B777X-8F", 3, "ACARS Stack Code Complete", "VDL Mode 2 Unit Test",
     date(2024, 7, 1), 5, "Complete", 200_000, 100.0, 195_000),
    ("B777X-8F", 3, "ACARS Stack Code Complete", "ACARS Peer Review",
     date(2024, 8, 1), 3, "Complete", 150_000, 100.0, 155_000),

    # ── B787-BPv8 ────────────────────────────────────────────────────────────
    ("B787-BPv8", 1, None, "BPv8 Kick-Off & Req Baseline",
     date(2024, 2, 1), 5, "Complete", 500_000, 100.0, 490_000),
    ("B787-BPv8", 1, None, "FANS 1/A+ Code Complete",
     date(2025, 6, 2), 10, "Complete", 2_200_000, 100.0, 2_350_000),
    ("B787-BPv8", 1, None, "Certification Test Entry",
     date(2026, 4, 1), 10, "Delayed", 2_800_000, 55.0, 1_400_000),
    ("B787-BPv8", 1, None, "STC Approval",
     date(2026, 11, 2), 15, "Planned", 1_500_000, 0.0, 0),
    # CAT-2 under Certification Test Entry
    ("B787-BPv8", 2, "Certification Test Entry", "DO-178C Test Procedures Approved",
     date(2026, 2, 2), 5, "Complete", 400_000, 100.0, 410_000),
    ("B787-BPv8", 2, "Certification Test Entry", "HIL Test Campaign Complete",
     date(2026, 6, 1), 10, "Delayed", 700_000, 35.0, 200_000),

    # ── EPIC-EPP ─────────────────────────────────────────────────────────────
    ("EPIC-EPP", 1, None, "Platform Architecture Baseline",
     date(2022, 9, 1), 10, "Complete", 1_500_000, 100.0, 1_450_000),
    ("EPIC-EPP", 1, None, "INTEGRITY RTOS BSP Release",
     date(2024, 3, 3), 10, "Complete", 3_800_000, 100.0, 3_950_000),
    ("EPIC-EPP", 1, None, "CPE Alpha — Protocol Engine",
     date(2025, 9, 1), 15, "Complete", 5_500_000, 100.0, 5_700_000),
    ("EPIC-EPP", 1, None, "CPE Beta — Full Integration",
     date(2026, 9, 1), 15, "At Risk", 7_000_000, 30.0, 1_800_000),
    ("EPIC-EPP", 1, None, "Platform Qualification",
     date(2027, 3, 1), 20, "Planned", 6_000_000, 0.0, 0),
    # CAT-2 under CPE Beta
    ("EPIC-EPP", 2, "CPE Beta — Full Integration", "ARINC 664 HAL Integration",
     date(2026, 5, 1), 10, "At Risk", 1_200_000, 50.0, 500_000),
    ("EPIC-EPP", 2, "CPE Beta — Full Integration", "Protocol Abstraction Layer Test",
     date(2026, 7, 1), 10, "Planned", 1_500_000, 10.0, 100_000),
    ("EPIC-EPP", 2, "CPE Beta — Full Integration", "Platform HIL Suite Pass",
     date(2026, 8, 3), 10, "Planned", 1_800_000, 0.0, 0),
    # CAT-3 under ARINC 664 HAL Integration
    ("EPIC-EPP", 3, "ARINC 664 HAL Integration", "Driver Unit Tests Pass",
     date(2026, 4, 1), 5, "Complete", 300_000, 100.0, 295_000),
    ("EPIC-EPP", 3, "ARINC 664 HAL Integration", "HAL Code Review",
     date(2026, 4, 21), 5, "At Risk", 200_000, 60.0, 100_000),

    # ── EMB-E2 ───────────────────────────────────────────────────────────────
    ("EMB-E2", 1, None, "E2 Req Baseline & ICD",
     date(2025, 7, 1), 10, "Complete", 700_000, 100.0, 680_000),
    ("EMB-E2", 1, None, "SW Porting Kick-Off",
     date(2026, 1, 5), 10, "Planned", 1_200_000, 20.0, 180_000),
    ("EMB-E2", 1, None, "E2 Integration & Bench Test",
     date(2027, 3, 1), 15, "Planned", 3_000_000, 0.0, 0),
    ("EMB-E2", 1, None, "E2 STC Approval",
     date(2028, 1, 2), 20, "Planned", 2_500_000, 0.0, 0),
    # CAT-2 under SW Porting Kick-Off
    ("EMB-E2", 2, "SW Porting Kick-Off", "ARINC 429 Driver Complete",
     date(2026, 8, 3), 10, "Planned", 400_000, 10.0, 30_000),
    ("EMB-E2", 2, "SW Porting Kick-Off", "UHF/VHF Modem HAL Complete",
     date(2026, 10, 1), 10, "Planned", 500_000, 0.0, 0),
]


# ---------------------------------------------------------------------------
# Tasks  (program_code, milestone_name, task_name, discipline,
#          planned_start, planned_finish, budgeted_hrs, actual_hrs,
#          status, pct_complete, assignee_name, priority,
#          blocker_flag, blocker_desc, notes)
# ---------------------------------------------------------------------------

TASK_STATUS = {
    "C": "Complete", "IP": "In Progress", "NS": "Not Started",
    "BL": "Blocked", "W": "Waiting",
}

TASKS = [
    # ── B777X-8F ─────────────────────────────────────────────────────────────
    # Under "PDR — Preliminary Design Review" (Complete)
    ("B777X-8F", "PDR — Preliminary Design Review",
     "System Architecture Definition", "Systems",
     date(2023, 9, 1), date(2023, 10, 15), 120, 125, "C", 100,
     "Rachel Kim", "High", False, None, "Completed with 5hrs overrun due to FANS scope addition."),
    ("B777X-8F", "PDR — Preliminary Design Review",
     "ICD v1.0 Release", "Systems",
     date(2023, 9, 18), date(2023, 10, 10), 80, 76, "C", 100,
     "Pavel Horak", "High", False, None, None),
    ("B777X-8F", "PDR — Preliminary Design Review",
     "PDR Package Preparation", "Systems",
     date(2023, 10, 16), date(2023, 10, 31), 40, 42, "C", 100,
     "Rachel Kim", "Normal", False, None, None),

    # Under "CDR — Critical Design Review" (Complete)
    ("B777X-8F", "CDR — Critical Design Review",
     "ACARS Stack Design Document", "Software",
     date(2024, 7, 1), date(2024, 9, 15), 200, 210, "C", 100,
     "Tomáš Novák", "High", False, None, "Peer review added 2 weeks."),
    ("B777X-8F", "CDR — Critical Design Review",
     "ATN Protocol Design", "Software",
     date(2024, 9, 1), date(2024, 12, 20), 180, 172, "C", 100,
     "Priya Nair", "High", False, None, None),
    ("B777X-8F", "CDR — Critical Design Review",
     "VDL Mode 2 Unit Tests", "Software",
     date(2024, 7, 1), date(2024, 8, 15), 60, 58, "C", 100,
     "Tomáš Novák", "Normal", False, None, None),
    ("B777X-8F", "CDR — Critical Design Review",
     "Safety Assessment Report v1", "Systems",
     date(2024, 10, 1), date(2025, 1, 10), 100, 98, "C", 100,
     "Pavel Horak", "High", False, None, None),

    # Under "SIL — Software Integration Lab" (At Risk)
    ("B777X-8F", "SIL — Software Integration Lab",
     "HIL Rig Setup & Validation", "V&V",
     date(2025, 9, 1), date(2025, 11, 30), 160, 155, "C", 100,
     "Ingrid Larsen", "High", False, None, None),
    ("B777X-8F", "SIL — Software Integration Lab",
     "ACARS Integration Testing", "V&V",
     date(2026, 1, 5), date(2026, 4, 30), 240, 180, "IP", 75,
     "Tony Nguyen", "High", False, None, "Progressing well — 3 open defects remaining."),
    ("B777X-8F", "SIL — Software Integration Lab",
     "ADS-B/C Functional Verification", "V&V",
     date(2026, 2, 1), date(2026, 5, 31), 120, 60, "IP", 50,
     "Jake Hoffman", "High", True,
     "Awaiting updated ADS-C test vectors from Boeing",
     "Blocked pending Boeing data delivery — ETA unknown."),
    ("B777X-8F", "SIL — Software Integration Lab",
     "Regression Suite Execution", "V&V",
     date(2026, 4, 1), date(2026, 7, 15), 200, 0, "Not Started", 0,
     "Ingrid Larsen", "High", False, None, None),

    # ── B787-BPv8 ────────────────────────────────────────────────────────────
    ("B787-BPv8", "FANS 1/A+ Code Complete",
     "FANS 1/A+ Stack Refactor", "Software",
     date(2024, 6, 1), date(2025, 3, 31), 320, 335, "C", 100,
     "Lucie Bernard", "High", False, None, "Delivered on schedule."),
    ("B787-BPv8", "FANS 1/A+ Code Complete",
     "CPDLC Message Handler Update", "Software",
     date(2024, 8, 1), date(2025, 4, 30), 160, 152, "C", 100,
     "Priya Nair", "High", False, None, None),
    ("B787-BPv8", "FANS 1/A+ Code Complete",
     "DO-178C Compliance Evidence Package", "Software",
     date(2025, 1, 6), date(2025, 6, 30), 120, 118, "C", 100,
     "Lucie Bernard", "High", False, None, None),
    ("B787-BPv8", "Certification Test Entry",
     "DO-178C Test Procedures Review", "V&V",
     date(2025, 10, 1), date(2026, 2, 15), 80, 82, "C", 100,
     "Ingrid Larsen", "High", False, None, None),
    ("B787-BPv8", "Certification Test Entry",
     "HIL Test Campaign Execution", "V&V",
     date(2026, 3, 1), date(2026, 7, 31), 280, 98, "IP", 35,
     "Ondrej Blaha", "High", True,
     "Test environment instability — 3 unexplained failures in regression suite",
     "Root cause analysis in progress. May impact STC timeline."),
    ("B787-BPv8", "Certification Test Entry",
     "SATCOM Datalink Verification", "V&V",
     date(2026, 5, 1), date(2026, 9, 30), 200, 0, "Not Started", 0,
     "Sanjana Rao", "High", False, None, "Waiting for HIL environment stabilization."),

    # ── EPIC-EPP ─────────────────────────────────────────────────────────────
    ("EPIC-EPP", "INTEGRITY RTOS BSP Release",
     "VxWorks 7 BSP Development", "Software",
     date(2022, 6, 1), date(2023, 9, 30), 480, 495, "C", 100,
     "Mei Zhang", "Critical", False, None, "Delivered with minor schedule slip."),
    ("EPIC-EPP", "INTEGRITY RTOS BSP Release",
     "Memory Management Subsystem", "Software",
     date(2023, 1, 1), date(2023, 8, 31), 240, 238, "C", 100,
     "Mei Zhang", "High", False, None, None),
    ("EPIC-EPP", "INTEGRITY RTOS BSP Release",
     "Interrupt Handler Framework", "Software",
     date(2023, 3, 1), date(2023, 7, 31), 160, 155, "C", 100,
     "Radek Dvorak", "High", False, None, None),
    ("EPIC-EPP", "CPE Alpha — Protocol Engine",
     "Protocol Abstraction Layer Design", "Software",
     date(2024, 1, 1), date(2025, 3, 31), 400, 412, "C", 100,
     "Lucie Bernard", "Critical", False, None, "Core deliverable — exceeded quality targets."),
    ("EPIC-EPP", "CPE Alpha — Protocol Engine",
     "ARINC 664 Driver Integration", "Software",
     date(2024, 6, 1), date(2025, 8, 31), 320, 308, "C", 100,
     "Radek Dvorak", "High", False, None, None),
    ("EPIC-EPP", "CPE Beta — Full Integration",
     "HAL Integration Testing", "V&V",
     date(2025, 10, 1), date(2026, 6, 30), 280, 140, "IP", 50,
     "Ondrej Blaha", "High", False, None, "On track — no blockers."),
    ("EPIC-EPP", "CPE Beta — Full Integration",
     "Protocol Abstraction Layer Test Suite", "V&V",
     date(2026, 1, 5), date(2026, 8, 31), 240, 24, "IP", 10,
     "Sanjana Rao", "High", False, None, "Test cases being written."),
    ("EPIC-EPP", "CPE Beta — Full Integration",
     "Platform HIL Integration Run", "V&V",
     date(2026, 6, 1), date(2026, 9, 30), 200, 0, "Not Started", 0,
     "Ingrid Larsen", "Critical", False, None, "Scheduled Q3 2026."),

    # ── EMB-E2 ───────────────────────────────────────────────────────────────
    ("EMB-E2", "E2 Req Baseline & ICD",
     "E2 System Requirements Capture", "Systems",
     date(2025, 4, 1), date(2025, 6, 30), 120, 118, "C", 100,
     "Anita Patel", "High", False, None, None),
    ("EMB-E2", "E2 Req Baseline & ICD",
     "Interface Control Document v0.1", "Systems",
     date(2025, 5, 1), date(2025, 7, 15), 80, 82, "C", 100,
     "Anita Patel", "High", False, None, None),
    ("EMB-E2", "SW Porting Kick-Off",
     "ARINC 429 Bus Driver Development", "Software",
     date(2026, 1, 5), date(2026, 9, 30), 240, 24, "IP", 10,
     "Arjun Sharma", "High", False, None, "Early stages — architecture complete."),
    ("EMB-E2", "SW Porting Kick-Off",
     "UHF/VHF Modem HAL Stub", "Software",
     date(2026, 3, 1), date(2026, 12, 31), 180, 0, "Not Started", 0,
     None, "High", False, None, "Awaiting ARINC 429 driver completion."),
    ("EMB-E2", "SW Porting Kick-Off",
     "Safety Assessment Phase 1", "Systems",
     date(2026, 1, 5), date(2026, 6, 30), 80, 40, "IP", 50,
     "Chris Alderman", "High", False, None, None),
    ("EMB-E2", "E2 Integration & Bench Test",
     "HIL Bench Hardware Setup", "V&V",
     date(2027, 1, 3), date(2027, 4, 30), 120, 0, "Not Started", 0,
     "Ben Hartley", "Normal", False, None, None),
]

def _rollup(spec: dict):
    if "_budget" in spec:
        return spec["_budget"], spec["_pct"]
    children = spec.get("children")
    if children:
        total_budget = 0.0
        weighted_pct = 0.0
        for child in children:
            b, p = _rollup(child)
            total_budget += b
            weighted_pct += b * p
        pct = round(weighted_pct / total_budget, 1) if total_budget else 0.0
        spec["_budget"] = round(total_budget, 2)
        spec["_pct"] = pct
    else:
        spec["_budget"] = spec["budget"]
        spec["_pct"] = spec["pct_complete"]
    return spec["_budget"], spec["_pct"]


def _phase_demands(peak_hours: float, start: date, end: date):
    total_days = (end - start).days
    if total_days <= 90:
        return [(start, end, peak_hours)]
    ramp_up_end = start + timedelta(days=int(total_days * 0.25))
    peak_end    = start + timedelta(days=int(total_days * 0.80))
    return [
        (start,                  ramp_up_end,               round(peak_hours * 0.5, 1)),
        (ramp_up_end + timedelta(days=1), peak_end,          peak_hours),
        (peak_end    + timedelta(days=1), end,               round(peak_hours * 0.4, 1)),
    ]



# ---------------------------------------------------------------------------
# Resource performance seed data
# (resource_name, category, title, detail, awarded_by, awarded_date)
# ---------------------------------------------------------------------------

RECOGNITIONS = [
    ("Tomáš Novák",   "Technical Excellence", "ACARS Stack Delivered Ahead of Schedule",
     "Completed VDL Mode 2 integration 3 weeks early with zero defects.",
     "Karen Liu", date(2024, 11, 15)),
    ("Priya Nair",    "Above & Beyond", "ATN Protocol Debugged Over Weekend",
     "Resolved blocking ATN session-layer bug over a holiday weekend.",
     "Karen Liu", date(2025, 3, 2)),
    ("Lucie Bernard", "Technical Excellence", "DO-178C Expert Author",
     "Authored the team's DO-178C compliance guideline adopted org-wide.",
     "David Reyes", date(2024, 6, 20)),
    ("Rachel Kim",    "Leadership", "Led B777X-8F Safety Review Board",
     "Facilitated two-day SRB with Boeing resulting in zero open actions.",
     "Marcus Webb", date(2025, 1, 10)),
    ("Ingrid Larsen", "Results", "HIL Rig Delivered On Budget",
     "Completed HIL rig build $40K under budget by reusing legacy hardware.",
     "Sandra Okafor", date(2025, 4, 5)),
    ("Zoe Harrington","Technical Excellence", "Flight Deck Integration Champion",
     "Identified 3 critical interface issues during early integration testing.",
     "Sandra Okafor", date(2025, 2, 28)),
    ("Mei Zhang",     "Innovation", "Automated RTOS Test Framework",
     "Built automated boot test framework cutting regression time by 40%.",
     "Karen Liu", date(2025, 5, 15)),
    ("Pavel Horak",   "Collaboration", "Cross-Site ICD Coordination",
     "Coordinated ICD updates between Phoenix and Brno teams seamlessly.",
     "Marcus Webb", date(2024, 9, 12)),
]

# (resource_name, title, description, target_date, status, pct_complete, weight, score)
GOALS = [
    ("Tomáš Novák",   "Complete ACARS Stack DO-178C Qualification",
     "Full qualification test campaign for ACARS/VDL SW.",
     date(2026, 9, 30), "In Progress", 60.0, 40.0, 7.5),
    ("Tomáš Novák",   "Mentor Junior Engineers on VDL Mode 2",
     "Technical mentorship for Arjun and Radek on datalink protocols.",
     date(2026, 12, 31), "In Progress", 50.0, 20.0, 8.0),
    ("Priya Nair",    "Deliver ATN/CPDLC Engine for B777X SIL",
     "Code complete and integrated for SIL entry.",
     date(2026, 6, 30), "At Risk", 65.0, 50.0, 6.5),
    ("Lucie Bernard", "Lead EPIC-EPP Protocol Abstraction Design",
     "Design and document the common protocol engine architecture.",
     date(2026, 8, 1), "In Progress", 70.0, 50.0, 9.0),
    ("Rachel Kim",    "Complete MBSE Model for EPIC-EPP",
     "Full SysML model of EPIC platform architecture.",
     date(2026, 7, 1), "In Progress", 55.0, 40.0, 8.5),
    ("Ingrid Larsen", "Expand HIL Suite to Cover FANS 1/A+",
     "Add FANS 1/A+ test scenarios to B787-BPv8 HIL rig.",
     date(2026, 5, 30), "In Progress", 40.0, 40.0, 7.0),
    ("Mei Zhang",     "Deliver RTOS BSP Release for EPIC Platform",
     "Full BSP release including VxWorks 7 migration.",
     date(2026, 6, 30), "At Risk", 50.0, 50.0, 7.0),
]

# (resource_name, rater_name, rating_type, period,
#  technical, delivery, collaboration, leadership, innovation, notes)
RATINGS = [
    ("Tomáš Novák",  "Karen Liu",   "manager", "2025-H2",
     9.0, 8.5, 7.5, 7.0, 8.0, "Excellent protocol knowledge; growing leadership."),
    ("Priya Nair",   "Karen Liu",   "manager", "2025-H2",
     9.5, 7.0, 8.0, 7.0, 8.5, "Strong ATN expertise; needs to improve delivery cadence."),
    ("Lucie Bernard","Karen Liu",   "manager", "2025-H2",
     9.5, 9.0, 8.5, 8.0, 8.5, "Top performer; consistently exceeds expectations."),
    ("Rachel Kim",   "Marcus Webb", "manager", "2025-H2",
     9.0, 8.5, 9.0, 8.5, 7.5, "Systems thinking is exceptional; great stakeholder mgmt."),
    ("Ingrid Larsen","Sandra Okafor","manager","2025-H2",
     8.5, 9.0, 8.0, 7.5, 7.0, "Reliable delivery; strong HIL expertise."),
    ("Mei Zhang",    "Karen Liu",   "manager", "2025-H2",
     8.5, 7.5, 8.0, 6.5, 9.0, "Creative solutions; excellent RTOS skills."),
    ("Tomáš Novák",  "Priya Nair",  "peer",    "2025-H2",
     9.0, 8.0, 8.5, 7.0, 8.0, "Great collaboration on shared datalink work."),
]

# Demand spec: (skill_name, hours_per_week, rate_name_or_None)
# Demands attach directly to the program (no WBS).

def _seed_demands(program: models.Program, specs: list, skills_by_name: dict,
                  rates_by_name: dict = None):
    """Flatten all demand tuples from WBS specs and attach directly to program."""
    def extract(specs_list):
        for spec in specs_list:
            for demand_tuple in spec.get("demands", []):
                if len(demand_tuple) == 2:
                    skill_name, hours = demand_tuple
                    rate_name = None
                else:
                    skill_name, hours, rate_name = demand_tuple
                skill = skills_by_name.get(skill_name)
                if skill is None:
                    continue
                rate = (rates_by_name or {}).get(rate_name) if rate_name else None
                for phase_start, phase_end, phase_hours in _phase_demands(hours, program.start_date, program.end_date):
                    program.demands.append(models.ResourceDemand(
                        skill=skill, rate=rate,
                        hours_per_week=phase_hours,
                        start_date=phase_start, end_date=phase_end,
                    ))
            if spec.get("children"):
                extract(spec["children"])
    extract(specs)


# ---------------------------------------------------------------------------
# Seeding
# ---------------------------------------------------------------------------

def seed(db: Session):
    if db.query(models.Program).count() > 0:
        return

    # Skills
    skills_by_name = {}
    for name, category in SKILLS:
        skill = models.Skill(name=name, category=category)
        db.add(skill)
        skills_by_name[name] = skill
    db.flush()

    # Resources
    resources_by_name = {}
    for r in RESOURCES:
        parts = r["name"].split()
        first, last = parts[0], parts[-1]
        resource = models.Resource(
            name=r["name"],
            title=r["title"],
            email=f"{first.lower()}.{last.lower()}@honeywell.com",
            department=r["department"],
            location=r["location"],
            years_experience=float(r["years_experience"]),
            weekly_capacity_hrs=float(r["capacity"]),
            initials=r["initials"],
            color=r["color"],
        )
        for skill_name, proficiency in r["skills"]:
            if skill_name in skills_by_name:
                resource.skills.append(
                    models.ResourceSkill(skill=skills_by_name[skill_name], proficiency=proficiency)
                )
        db.add(resource)
        resources_by_name[r["name"]] = resource
    db.flush()

    # Manager hierarchy
    for r in RESOURCES:
        if r["manager"]:
            resources_by_name[r["name"]].manager = resources_by_name[r["manager"]]
    db.flush()

    # Build rates lookup
    rates_by_name = {r.name: r for r in db.query(models.EngineeringRate).all()}

    # Programs + direct demands (no WBS)
    programs_by_code = {}
    for code, keycode, name, description, status, health, start, end, budget, pm_name in PROGRAMS:
        program = models.Program(
            code=code, keycode=keycode, name=name, description=description,
            status=status, health=health, start_date=start, end_date=end,
            budget=budget, pm_name=pm_name,
        )
        db.add(program)
        db.flush()
        _seed_demands(program, WBS_SPECS[code], skills_by_name, rates_by_name)
        programs_by_code[code] = program

    db.flush()

    # Assignments — attach directly to program
    for resource_name, program_code, _wbs_code, allocation_pct, role in ASSIGNMENTS:
        if resource_name not in resources_by_name or program_code not in programs_by_code:
            continue
        db.add(models.Assignment(
            resource=resources_by_name[resource_name],
            program=programs_by_code[program_code],
            allocation_pct=allocation_pct,
            role=role,
            start_date=ASSIGN_START,
            end_date=ASSIGN_END,
        ))

    db.commit()

    # --- Milestones ---
    # Build lookup: (program_code, milestone_name) → Milestone object
    # so CAT-2/3 can reference their parents by name.
    from datetime import timedelta as _td

    def _add_working_days(start, n):
        d = start; added = 0
        while added < n:
            d += _td(days=1)
            if d.weekday() < 5: added += 1
        return d

    # programs_by_code already built above — reuse it
    ms_by_name = {}   # (prog_code, name) → Milestone

    for prog_code, cat, parent_ref, name, baseline, margin, status, bfcast, pct_act, bact in MILESTONES:
        prog = programs_by_code.get(prog_code)
        if not prog: continue

        # Resolve parent
        parent = None
        if parent_ref:
            parent = ms_by_name.get((prog_code, parent_ref))

        scheduled = _add_working_days(baseline, margin)
        ms = models.Milestone(
            program=prog,
            parent_id=parent.id if parent else None,
            name=name,
            category=cat,
            baseline_date=baseline,
            margin_days=margin,
            scheduled_date=scheduled,
            status=status,
            budget_forecast=bfcast,
            pct_complete_actual=pct_act,
            budget_actual=bact,
        )
        db.add(ms)
        db.flush()
        ms_by_name[(prog_code, name)] = ms

    db.commit()

    # --- Recognitions ---
    for res_name, category, title, detail, awarded_by, awarded_date in RECOGNITIONS:
        r = resources_by_name.get(res_name)
        if not r: continue
        db.add(models.ResourceRecognition(
            resource=r, category=category, title=title, detail=detail,
            awarded_by=awarded_by, awarded_date=awarded_date,
        ))

    # --- Goals ---
    for res_name, title, desc, target_date, status, pct, weight, score in GOALS:
        r = resources_by_name.get(res_name)
        if not r: continue
        db.add(models.ResourceGoal(
            resource=r, title=title, description=desc,
            target_date=target_date, status=status,
            pct_complete=pct, weight=weight, score=score,
        ))

    # --- Ratings ---
    for res_name, rater, rtype, period, tech, delivery, collab, lead, innov, notes in RATINGS:
        r = resources_by_name.get(res_name)
        if not r: continue
        scores = [tech, delivery, collab, lead, innov]
        composite = round(sum(scores) / len(scores), 2)
        db.add(models.ResourceRating(
            resource=r, rater_name=rater, rating_type=rtype, period=period,
            technical_score=tech, delivery_score=delivery,
            collaboration_score=collab, leadership_score=lead,
            innovation_score=innov, composite_score=composite, notes=notes,
        ))

    db.commit()

    # --- Tasks ---
    # Build milestone lookup by (program_code, milestone_name)
    ms_lookup = {}
    for p in db.query(models.Program).all():
        for ms in p.milestones:
            ms_lookup[(p.code, ms.name)] = ms

    TASK_DISCIPLINES = ["Software", "Systems", "V&V", "Hardware", "Program"]

    for (prog_code, ms_name, task_name, discipline,
         ps, pf, bh, ah, status_key, pct, assignee_name,
         priority, blocker, blocker_desc, notes) in TASKS:
        ms = ms_lookup.get((prog_code, ms_name))
        if not ms:
            continue
        prog = programs_by_code.get(prog_code)
        if not prog:
            continue
        assignee = resources_by_name.get(assignee_name) if assignee_name else None
        # Resolve status string (already full strings in TASKS)
        status = status_key if status_key not in TASK_STATUS else TASK_STATUS[status_key]
        # Compute ETC
        etc = max(0.0, bh - ah) if ah < bh else 0.0
        db.add(models.Task(
            program_id=prog.id,
            milestone_id=ms.id,
            assignee_id=assignee.id if assignee else None,
            name=task_name,
            discipline=discipline,
            priority=priority,
            planned_start=ps,
            planned_finish=pf,
            budgeted_hours=float(bh),
            actual_hours=float(ah),
            etc_hours=etc,
            status=status,
            pct_complete=float(pct),
            blocker_flag=blocker,
            blocker_description=blocker_desc,
            notes=notes,
        ))

    db.commit()


def seed_rates(db):
    """Idempotently seed engineering types/rates."""
    existing = {r.name for r in db.query(models.EngineeringRate).all()}
    for name, rate, desc in ENGINEERING_RATES:
        if name not in existing:
            db.add(models.EngineeringRate(name=name, cost_per_hour=rate, description=desc))
    db.commit()


def seed_sites(db):
    """Idempotently seed office sites."""
    existing = {s.name for s in db.query(models.Site).all()}
    for name, code, country in INITIAL_SITES:
        if name not in existing:
            db.add(models.Site(name=name, code=code, country=country, active=True))
    db.commit()

def seed_users(db):
    """Seed default users if none exist."""
    from .auth import hash_password
    if db.query(models.User).count() > 0:
        return

    # Admin superuser — no resource link needed
    db.add(models.User(
        username="admin",
        hashed_password=hash_password("admin"),
        role="admin",
        resource_id=None,
        is_active=True,
    ))

    # Jake Hoffman — ADS-B Software Engineer, engineer role
    jake = db.query(models.Resource).filter(
        models.Resource.name.ilike("%jake%hoffman%")
    ).first()
    db.add(models.User(
        username="jake.hoffman",
        hashed_password=hash_password("vector123"),
        role="engineer",
        resource_id=jake.id if jake else None,
        is_active=True,
    ))

    # Seed one PM per manager in seed data
    managers = db.query(models.Resource).filter(
        models.Resource.title.ilike("%manager%")
    ).all()
    for mgr in managers:
        uname = mgr.name.lower().replace(" ", ".").replace("á","a").replace("ö","o")
        if not db.query(models.User).filter(models.User.username == uname).first():
            # Director-titled resources get manager role; others get project_manager
            title_lower = (mgr.title or '').lower()
            role = "manager" if any(x in title_lower for x in ['director', 'manager', 'vp', 'lead']) else "project_manager"
            db.add(models.User(
                username=uname,
                hashed_password=hash_password("vector123"),
                role=role,
                resource_id=mgr.id,
                is_active=True,
            ))

    db.commit()
    print("✓ Users seeded (admin/admin, jake.hoffman/vector123, + managers)")
