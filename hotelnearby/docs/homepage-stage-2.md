# Hotelnearby Stage 2 — Homepage redesign

Status: Implemented for review.

## Hero

- Uses the owner-selected local image at `/images/homepage-hero.webp`.
- Image is decorative, responsive, and loaded with Next Image priority.
- Navy gradient overlays maintain headline and form contrast.
- Search form retains the existing `/search` GET endpoint and parameters: `q`, `category`, `minPrice`, and `maxPrice`.
- No booking dates, guest reservation flow, availability calendar, or accommodation payment controls were added.
- Copy makes direct provider contact and the no-booking model explicit.
- The image is atmospheric only and is not represented as a listed Nigerian property.

## Editorial treatment

- Accommodation category cards have been restyled with a more editorial hierarchy, navy typography, champagne accents, generous spacing and subtle hover treatment.
- Existing category destinations and labels remain unchanged.
- Existing real-data homepage destination selection, sponsored placements, empty states, Travel Journal, events, newsletter and provider CTA sections remain in place.

## Review checklist

- [ ] Verify hero image crop at 360px, 390px, 768px, 1024px and desktop widths.
- [ ] Verify form submits expected query parameters to `/search`.
- [ ] Verify keyboard focus and labels.
- [ ] Verify the homepage at production build with configured public environment variables.
