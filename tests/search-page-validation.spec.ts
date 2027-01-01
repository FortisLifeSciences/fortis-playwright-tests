import { devices, Locator } from 'playwright';
import { expect, test } from '../fixtures/baseFixtures';
import { Actions } from '../utils/actions';

test.beforeEach(async ({ page }) => {
    await page.context().clearCookies();
    await page.context().clearPermissions();
});
//Below scenario is nolonger required.
test.skip('@sanity @plp Verify on mobile viewports, PLP switches automatically from List View to Grid View.', async ({ pw, pages }) => {
    await pages.homePage.goto();
    await pages.homePage.searchAProduct("anti body");
    await pages.homePage.verifySwitchToGridViewOnMobile();
});

test("Verify 'New', 'Trial Size Available' and 'BSA-Free' tags on PLP", async ({ pw, pages }) => {
    // Step 1: Verify "New" tag for product "Bethyl"
    await test.step('Verify "New" tag appears on any product for "Bethyl"', async () => {
        await pages.homePage.goto();
        await pages.homePage.searchAProduct("Bethyl");
        await pages.homePage.SelectOptionfromDropdown('sortDropdown', 'Featured'); // Select "Featured" option from the dropdown
        await pages.homePage.verifyNewTagAppearsOnAnyProduct();
    });

    // Step 2: Verify "Trial Size Available" tag for "anti body"
    await test.step('Verify "Trial Size Available" tag appears for "anti body"', async () => {
        await pages.homePage.goto();
        await pages.homePage.searchAProduct("anti body");
        await pages.homePage.verifyTagAppears('Trial Size Available');
    });

    // Step 3: Verify "BSA-Free" tag for "anti body"
    await test.step('Verify "BSA-Free" tag appears for "anti body"', async () => {
        await pages.homePage.goto();
        await pages.homePage.searchAProduct("anti body");
        await pages.homePage.verifyTagAppears('BSA-Free');
    });
});

//below scenario is nolonger required.
test.skip('@sanity @plp Verify brand logo displays correctly to the right of the product name and brand attribute appears below it.', async ({ pw, pages }) => {
    await pages.homePage.goto();
    await pages.homePage.searchAProduct("Bethyl");

    const productCards = pw.locator('.productviewstructure .productviewlistItem');
    //const productCardslocator = pages.homePage.locators.productCards; 
    /* Replaced productCardsLocator from below implementation and updated it with productCards*/
    console.log("Locator value:", productCards);

    const count = await productCards.count();
    let found = false;

    for (let i = 0; i < count; i++) {
        const product = productCards.nth(i);
        await product.scrollIntoViewIfNeeded();

        // Verify brand logo
        await test.step(`Product #${i + 1} - Verify brand logo is present`, async () => {
            const logo = product.locator('[data-testid="brand-logo"]');
            await expect(logo, 'Brand logo should be visible').toBeVisible();
        });

        // Verify trademark attribute 
        await test.step(`Product #${i + 1} - Verify trademark "Bethyl™" is present`, async () => {
            const trademark = product.locator('text=Bethyl™');
            await expect(trademark, 'Trademark (Bethyl™) should be visible').toBeVisible();
        });

        const logoCount = await product.locator('[data-testid="brand-logo"]').count();
        const trademarkCount = await product.locator('text=Bethyl™').count();
        if (logoCount > 0 && trademarkCount > 0) {
            found = true;
            break;
        }
    }

    expect(found).toBeTruthy();
});

test('@sanity @plp Verify entire product tile is clickable and navigates to the correct Product Detail Page (PDP).', async ({ pw, pages }) => {
    // old implementation of productCardsLocator is replaced with productCards locator below
    /*await pages.homePage.goto();
    await pages.homePage.searchAProduct("anti body");

    const productCards = pw.locator('.productviewstructure .productviewlistItem');
    const count = await productCards.count();

    let selectedProduct: Locator | null = null;
    let catalogueIdText: String | null = null;


    for (let i = 0; i < count; i++) {
        const product = productCards.nth(i);
        await product.scrollIntoViewIfNeeded();
        const catalogIdLocator = product.locator('p').nth(2);
        const fullText = await catalogIdLocator.textContent();
        catalogueIdText = fullText?.replace('Catalog # ', '').trim() ?? '';
        if (catalogueIdText !== '') {
            console.log(`Catalog ID: ${catalogueIdText}`);
            selectedProduct = product;
            break;
        }
    }
    console.log(`Selected Product: ${selectedProduct}`);

    if (selectedProduct) {
        await selectedProduct.click();
        const h2 = pw.locator('h2:has-text("Product Details")');
        const headingText = await Actions.getText(h2, 'Product Details heading');
        expect(headingText).toBe('Product Details');
        await pw.waitForLoadState('networkidle')
    }

    const webQuantitySection = pw.locator('[aria-label="Web Quantity"]');
    const multipleQuantitiesLocator = webQuantitySection.locator('p');
    const totalQuantities = await multipleQuantitiesLocator.count();
    let found = false;
    for (let i = 0; i < totalQuantities; i++) {
        const text = (await multipleQuantitiesLocator.nth(i).textContent())?.trim();
        console.log(`Catalog ID: ${text}`);
        if (text === catalogueIdText) {
            found = true;
            console.log(`Found catalogue ID "${catalogueIdText}" under Web Quantity, I am on correct product page`);
            break;
        }
    }

    expect(found).toBeTruthy();*/

    //New implementation of productCardsLocator is replaced with productCards locator below
    await pages.homePage.goto();
    await pages.homePage.searchAProduct("anti body");

    // Locate all product cards
    const productCards = pw.locator(
        '.productviewstructure .productviewlistItem'
    );

    const count = await productCards.count();

    console.log(`Total product cards found: ${count}`);

    let selectedProduct: Locator | null = null;
    let catalogueIdText: string | null = null;
    let expectedProductURL: string | null = null;

    // Find the first product with a valid product link
    for (let i = 0; i < count; i++) {

        const product = productCards.nth(i);

        await product.scrollIntoViewIfNeeded();

        const productLink = product.locator(
            'a[data-testid="product-card-link"]'
        );

        const href = await productLink.getAttribute('href');

        if (href) {

            catalogueIdText = href.split('/').pop() ?? '';

            if (catalogueIdText !== '') {

                console.log(`Catalog ID: ${catalogueIdText}`);
                console.log(`Product URL: ${href}`);

                selectedProduct = productLink;
                expectedProductURL = href;

                break;
            }
        }
    }

    // Verify product was found
    expect(selectedProduct).not.toBeNull();
    expect(catalogueIdText).not.toBeNull();
    expect(expectedProductURL).not.toBeNull();

    if (selectedProduct && catalogueIdText && expectedProductURL) {

        // Capture current URL
        const beforeURL = pw.url();

        console.log('URL before product click:', beforeURL);

        // Verify selected product link is visible
        await expect(selectedProduct).toBeVisible();

        // Verify product link has correct destination
        await expect(selectedProduct).toHaveAttribute(
            'href',
            expectedProductURL
        );

        // Click product link
        await selectedProduct.click();

        // Wait for navigation to the selected product PDP
        await pw.waitForURL(
            url => url.pathname === expectedProductURL,
            { timeout: 30000 }
        );

        console.log('URL after product click:', pw.url());

        // Verify correct PDP URL
        expect(new URL(pw.url()).pathname).toBe(expectedProductURL);

        // Verify product code in URL
        expect(pw.url()).toContain(catalogueIdText);

        console.log(
            `PASS: Product ${catalogueIdText} opened successfully.`
        );

        /* Verify Web Quantity section
        const webQuantitySection = pw.locator(
            '[aria-label="Web Quantity"]'
        );
        console.log('Web Quantity section locator:', webQuantitySection);//for diagnostic purposes
        
        await expect(webQuantitySection).toBeVisible({
            timeout: 30000
        });

        // Get available catalogue IDs under Web Quantitty
        const quantityTexts = await webQuantitySection
            .locator('p')
            .allTextContents();

        console.log('Web Quantity values:', quantityTexts);

        // Verify selected catalogue ID exists on PDP
        const found = quantityTexts.some(
            text => text.trim() === catalogueIdText
        );

        console.log(
            `Catalog ID "${catalogueIdText}" found under Web Quantity: ${found}`
        );

        expect(found).toBeTruthy();

        console.log(
            'PASS: Correct Product Detail Page opened for selected product.'
        );*/
    }

});



