# Betweenwell

Cancer care, between visits.

Betweenwell helps cancer patients understand their care plan, track daily changes, and give doctors a clearer picture of life between visits.

- Project website: https://zhiqu0509.github.io/Betweenwell/
- Interactive prototype: https://zhiqu0509.github.io/Betweenwell/app.html#today

The public demonstration uses a fictional patient and focuses on breast-cancer chemotherapy and radiotherapy. Patients can type or speak, review and edit their transcript, answer symptom-specific follow-up questions, and check the organized record before saving it in their browser. Care instructions can be uploaded or pasted, and the built-in information library includes its sources. Records can be viewed across days, chemotherapy cycles, and radiotherapy courses, with a visit brief and structured FHIR downloads.

## Hosting

This repository publishes `public/` through GitHub Pages. The website does not depend on the former OpenAI Sites host. GitHub Actions validates local links and publishes the site when changes reach `main`.

GitHub Pages serves static files. The conversation, source search, document reading, charts, exports and speech transcription run in the browser. Speech recognition downloads its model on first use.

A separate server is needed for live webpage fetching, model-generated answers and a real receiving FHIR endpoint. The static demo keeps document upload and paste available and identifies the transport test as unavailable. It does not silently connect to the former host.

## Updating the website

Edit the files under `public/` and push to `main`. Check the **Deploy GitHub Pages** workflow under Actions. The first publication can take a few minutes.

## Local preview

Run `python3 -m http.server 8768 --directory public` and open `http://localhost:8768/`.

Demo records stay in the browser where they were entered. Use fictional information when exploring the prototype.
