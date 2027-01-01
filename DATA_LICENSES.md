# Data and licences

- **Study** (`src/engine/study.json`): results that we worked out ourselves. The maximums, deductibles and percents are copied as numbers from six 2027 federal dental brochures, Standard option, in network, published by the [US Office of Personnel Management](https://www.opm.gov/healthcare-insurance/healthcare/plan-information/). Each link is in the file. The fees are from New York's [workers' compensation dental fee schedule](https://apps.wcb.ny.gov/content/main/regulations/adopted/dental-fee-2025-10/dental-fee-schedule.pdf), effective November 13, 2025. No brochure or fee schedule is in this repository. The insurers and agencies had no part in the study.
- **Treatment names**: our own plain words. CDT codes and their descriptions belong to the American Dental Association. None ship with the product. A practice can type its own codes, under its own license.
- **Sample practice** (`src/product/demo.ts`, `seed.ts`): made up by us, with round fees and invented dental plans. Phone numbers are 555-01xx.
- **Fonts**: Baloo 2 (`public/OFL-Baloo2.txt`) and Nunito Sans (`public/OFL-NunitoSans.txt`), with fewer characters. The font in the PDF is made from Nunito Sans and renamed (`src/product/fonts/`). SIL Open Font License 1.1.
- **Code packages**: listed in `package-lock.json`. No model ships with the product.
