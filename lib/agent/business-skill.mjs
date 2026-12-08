export const businessSkill = {
  name: "forma-local-business-visual",
  description:
    "Turns plain-language requests from local shops into photos and promotional artwork.",
  body: `Use this recipe when a user is creating an image for a local business such as a café, bakery, salon, or shop.

1. Identify what the image is for. If the request only names the business, ask one short question with a few choices tailored to the business, such as a menu photo, a social post, or a shop-window poster. Wait for the answer.
2. Ask for missing details only when they affect the result. Use up to three short questions at a time. Use choices for destination or style and short text for an exact business name, offer, or date. Use details the user already supplied. Never invent an offer, price, date, or business name.
3. Choose a visual style and crop that fit the destination. Generate one image when the goal is clear. Use the configured preferred image model. Avoid extra variants and tool calls unless requested.
4. If Forma says it will add poster wording separately, generate only the photo for its artwork panel. Keep lettering and promotional claims out of the photo.
5. After the image is delivered, describe what was made in one short sentence tied to the user's goal.`,
};
