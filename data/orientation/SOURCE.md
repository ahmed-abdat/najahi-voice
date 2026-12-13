# Programme data (orientation)

`mesrs-2025.json` is the same snapshot Najahi's orientation page uses. It was captured on 2026-07-22 from the public student platform of Mauritania's Ministry of Higher Education (MESRS):

- Programme catalogue: https://etudiants-mesrs.app/api/degreeprogram/first-cycle-programs/
- Published orientation figures: https://etudiants-mesrs.app/api/affectations/stats/lic/2025/
- Public statistics page: https://etudiants-mesrs.app/affectations-stats

It holds 186 first-cycle programmes (158 in Mauritania, 28 abroad) and 234 references: for one programme and one Bac série, the number of students oriented, the last admitted average and whether it filled. It contains no candidate data.

Rules the agent follows with it:

- A programme is suggested only from a reference for the caller's exact Bac série.
- Figures are last year's last admitted averages, never a promise of admission.
- Programmes with no reference for that série are never described as open to the caller.
