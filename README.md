# Tol (तोल)

**Know what every dish really costs, what to charge for it, and what to buy.** Free, open source, and it runs in your browser. For cafés, home bakers, cloud kitchens and caterers.

**Open it: https://ashrutarora.github.io/tol/**

![A paneer butter masala recipe with the cost of each ingredient and where the selling price goes](docs/recipe.png)

*Tol* is Hindi for weighing something out.

## How it works

1. **Paste a recipe.** It reads lines like `1½ cups flour, sifted`, `Butter 200 g` and `3 eggs`.
2. **Fill in what you pay.** Enter the pack you buy, such as ₹275 for 500 g. You can paste a whole price list from a spreadsheet.
3. **See the cost.** Each dish shows what its ingredients cost, their share of the selling price, and what to charge to reach your target.
4. **Compare the menu.** Add weekly sales to see which dishes earn the most, and which to push, reprice or drop.
5. **Plan the cooking.** Say how many portions you are making to get a shopping list in full packs and a scaled recipe for the kitchen.

When a price goes up, every dish that uses it is costed again, and you are told which ones have gone over target.

![The menu page, comparing dishes](docs/menu.png)

## Good to know

- **Bases** such as gravies, doughs and spice mixes can go inside other recipes, as deep as you like.
- It allows for peel and trimming, wages, and tax included in your prices.
- It converts between weights, cups, spoons and pieces. Common ingredients start with a typical weight for a cup, which you can change.
- A missing price is always pointed out. It is never counted as free.
- It works offline after the first visit, with no account and no limit on the number of recipes.
- Your recipes and prices stay in your browser. **Save a file now and then**, because clearing your browser's data deletes them.

## What it does not do

- Keep track of stock, invoices or sales as they happen
- Share a book live between people. You can send someone a saved file
- Work out nutrition or allergens
- Add rent and electricity. It shows what is left to pay for them

## How far to trust it

The tests check conversions, trimming, recipes inside recipes and shopping lists against amounts worked out by hand. **No restaurant has used it yet.** The typical cup weights are averages, so weigh your own flour once if you measure by the cup. The example kitchen's prices are made up.

## Run it yourself

There is nothing to build. Serve the folder with any web server, for example `npm start`. Run the tests with `npm test`.

MIT License. The [Red Hat Text](https://github.com/RedHatOfficial/RedHatFont) font is under the SIL Open Font License.
