"""
Academic metadata structure for Gautam Buddha University (GBU).
Provides structured departments, their respective degree courses, available specializations,
and academic batches.
"""

GBU_ACADEMIC_DATA = {
    "departments": [
        {
            "id": "cse",
            "name": "Computer Science & Engineering",
            "school": "School of Information and Communication Technology (SOICT)",
            "courses": [
                {
                    "id": "btech_cse",
                    "name": "B.Tech",
                    "duration_years": 4,
                    "specializations": [
                        "Data Science",
                        "Artificial Intelligence & Machine Learning",
                        "Cyber Security",
                        "Cloud Computing",
                        "Internet of Things",
                        "General / Core"
                    ]
                },
                {
                    "id": "integrated_mtech_cse",
                    "name": "Integrated B.Tech - M.Tech",
                    "duration_years": 5,
                    "specializations": [
                        "Artificial Intelligence",
                        "Data Science & Analytics",
                        "Software Engineering"
                    ]
                },
                {
                    "id": "mtech_cse",
                    "name": "M.Tech",
                    "duration_years": 2,
                    "specializations": [
                        "Computer Science & Engineering",
                        "Software Engineering",
                        "Intelligent Systems & Robotics"
                    ]
                },
                {
                    "id": "bca",
                    "name": "BCA",
                    "duration_years": 3,
                    "specializations": []
                },
                {
                    "id": "mca",
                    "name": "MCA",
                    "duration_years": 2,
                    "specializations": [
                        "Data Science",
                        "Cloud Computing & DevOps"
                    ]
                },
                {
                    "id": "phd_cse",
                    "name": "Ph.D.",
                    "duration_years": 3,
                    "specializations": []
                }
            ]
        },
        {
            "id": "ece",
            "name": "Electronics & Communication Engineering",
            "school": "School of Information and Communication Technology (SOICT)",
            "courses": [
                {
                    "id": "btech_ece",
                    "name": "B.Tech",
                    "duration_years": 4,
                    "specializations": [
                        "VLSI Design",
                        "Wireless & Mobile Communication",
                        "Embedded Systems & IoT",
                        "General / Core"
                    ]
                },
                {
                    "id": "mtech_ece",
                    "name": "M.Tech",
                    "duration_years": 2,
                    "specializations": [
                        "VLSI Design",
                        "Wireless Communication & Signal Processing"
                    ]
                }
            ]
        },
        {
            "id": "biotech",
            "name": "Biotechnology",
            "school": "School of Biotechnology (SOBT)",
            "courses": [
                {
                    "id": "btech_biotech",
                    "name": "B.Tech",
                    "duration_years": 4,
                    "specializations": [
                        "Genetic Engineering",
                        "Bioinformatics & Computational Biology",
                        "General / Core"
                    ]
                },
                {
                    "id": "bsc_biotech",
                    "name": "B.Sc. (Hons)",
                    "duration_years": 3,
                    "specializations": []
                },
                {
                    "id": "msc_biotech",
                    "name": "M.Sc.",
                    "duration_years": 2,
                    "specializations": [
                        "Biotechnology",
                        "Applied Microbiology"
                    ]
                }
            ]
        },
        {
            "id": "management",
            "name": "Management Studies",
            "school": "School of Management (SOM)",
            "courses": [
                {
                    "id": "bba",
                    "name": "BBA",
                    "duration_years": 3,
                    "specializations": [
                        "Marketing & Digital Media",
                        "Finance & Banking",
                        "Human Resource Management"
                    ]
                },
                {
                    "id": "bba_mba_integrated",
                    "name": "Integrated BBA - MBA",
                    "duration_years": 5,
                    "specializations": [
                        "Financial Management",
                        "Marketing",
                        "Business Analytics"
                    ]
                },
                {
                    "id": "mba",
                    "name": "MBA",
                    "duration_years": 2,
                    "specializations": [
                        "Business Analytics",
                        "Finance",
                        "Marketing",
                        "Operations & Supply Chain",
                        "Human Resource"
                    ]
                }
            ]
        },
        {
            "id": "mechanical",
            "name": "Mechanical Engineering",
            "school": "School of Engineering (SOE)",
            "courses": [
                {
                    "id": "btech_me",
                    "name": "B.Tech",
                    "duration_years": 4,
                    "specializations": [
                        "Thermal & Energy Systems",
                        "Design & Manufacturing",
                        "Robotics & Automation",
                        "General / Core"
                    ]
                },
                {
                    "id": "mtech_me",
                    "name": "M.Tech",
                    "duration_years": 2,
                    "specializations": [
                        "Thermal Engineering",
                        "CAD / CAM"
                    ]
                }
            ]
        },
        {
            "id": "civil",
            "name": "Civil Engineering",
            "school": "School of Engineering (SOE)",
            "courses": [
                {
                    "id": "btech_ce",
                    "name": "B.Tech",
                    "duration_years": 4,
                    "specializations": [
                        "Structural Engineering",
                        "Environmental Engineering & Water Resources",
                        "Transportation Engineering",
                        "General / Core"
                    ]
                },
                {
                    "id": "mtech_ce",
                    "name": "M.Tech",
                    "duration_years": 2,
                    "specializations": [
                        "Structural Engineering",
                        "Environmental Engineering"
                    ]
                }
            ]
        },
        {
            "id": "law",
            "name": "Law, Justice & Governance",
            "school": "School of Law, Justice & Governance (SOLJG)",
            "courses": [
                {
                    "id": "ba_llb",
                    "name": "B.A. LL.B. (Integrated)",
                    "duration_years": 5,
                    "specializations": [
                        "Corporate & Commercial Law",
                        "Criminal & Cyber Law",
                        "Constitutional Law"
                    ]
                },
                {
                    "id": "bba_llb",
                    "name": "B.B.A. LL.B. (Integrated)",
                    "duration_years": 5,
                    "specializations": [
                        "Corporate Law & Taxation",
                        "Intellectual Property Rights"
                    ]
                },
                {
                    "id": "llm",
                    "name": "LL.M.",
                    "duration_years": 1,
                    "specializations": []
                }
            ]
        },
        {
            "id": "humanities",
            "name": "Humanities & Social Sciences",
            "school": "School of Humanities and Social Sciences (SOHSS)",
            "courses": [
                {
                    "id": "ba_hons",
                    "name": "B.A. (Hons)",
                    "duration_years": 3,
                    "specializations": [
                        "English Literature",
                        "Psychology",
                        "Political Science"
                    ]
                },
                {
                    "id": "ma",
                    "name": "M.A.",
                    "duration_years": 2,
                    "specializations": [
                        "English",
                        "Applied Psychology",
                        "Mass Communication"
                    ]
                }
            ]
        }
    ],
    "batches": [
        "2021–2025",
        "2022–2026",
        "2023–2027",
        "2024–2028",
        "2025–2029",
        "2026–2030"
    ]
}
