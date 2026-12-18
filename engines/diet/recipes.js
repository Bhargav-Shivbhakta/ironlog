// Recipes, servings, big-pot shares, meals and what a meal uses up. Port of assets/diet-core.js (the pot-aware version that
// diet-v2.js uses) and apps/diet.html (defaultRecipesForMeal, mealHasChoice, recipeServingN, mealNutrition, consumptionFor, mergeConsumption).
// Two files so the Today peek loads only the first: recipes-core.js (recipes, servings, pots, meals), recipes-use.js (what eating uses up).
export * from './recipes-core.js';
export * from './recipes-use.js';
