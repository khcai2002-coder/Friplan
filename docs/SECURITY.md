# Friplan: security and privacy rules

This repository is public. Assume anything committed here is read by strangers.

## Secrets
- Never commit `.env`, keys or credentials. CI runs a secret scan.
- The Firebase web config is public by design and is the only key the app may contain. It protects nothing: the rules do.

## Access
- [`firestore.rules`](../firestore.rules) is the only real boundary. Hiding a button is not access control.
- What each role may do: [firestore-rules.md](firestore-rules.md). Keep the rules, that page and the [rules tests](../scripts/rules-test/README.md) in step.
- Writes use field allowlists. Private memos are readable only by their owner, not the organizer.

## Personal data
- Do not store passport, ID or booking reference numbers.
- The public itinerary is built from an explicit allowlist (`src/utils/publicShare.ts`). Adding a field there needs the owner's approval.
- Do not cache sign-in or database requests in the service worker.

## Outside calls
- Only Firebase, OpenFreeMap tiles, Photon (search while typing) and Nominatim (submitted search and naming a picked point). Google Maps and pasted links open only when the user taps them.
- Keep the search rate limits, attribution and remote off switches. A new outside service needs the owner's approval.

## Changes
- Rules, money and real user data count as `sensitive` work: the workflow's sensitive checklist applies.
- Rules go live only after the owner's approval, never from a writer or CI.
- No paid plan or billing account.
- Do not describe unfixed weaknesses in this repository; tell the owner privately.
