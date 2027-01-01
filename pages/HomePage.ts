// pages/HomePage.ts
import { Page, Locator, expect } from '@playwright/test';
import * as UIActions from '../utils/actions';
import { LocatorFactory } from '../locators/locatorFactory'; // adjust path as needed

export class HomePage {
    readonly page: Page;
    readonly locators: Record<string, Locator>;

    constructor(page: Page) {
        this.page = page;
        const factory = new LocatorFactory(page);
        this.locators = factory.getPageLocators('homePage');
    }

    //Code updated on 31 Dec 2026 to handle cookie banner inside iframe - Abhijit S
    async goto() : Promise<void>{
        await this.page.goto('/');
        await this.page.waitForLoadState('domcontentloaded');

    // Close promotion popup if it appears
    await this.closePromotionPopup();

    // Handle cookie banner inside iframe
    const cookieFrame = this.page.frameLocator('#ifrmCookieBanner');
    const declineButton = cookieFrame.locator('#sp-decline');

    try {
        await declineButton.waitFor({ state: 'visible', timeout: 10000});

        await declineButton.click();

        console.log('Cookie banner declined successfully');

        await this.page.locator('#main-cookie-banner').waitFor({ state: 'hidden', timeout: 10000});
    } catch {
        console.log('Cookie banner not displayed or already dismissed.');
    }
    }

    //Added to solve pop-up closing issue - Abhijit S 31-12-2026
    async closeCookieBanner(): Promise<void> {
    const cookieDialog = this.page.locator('#main-cookie-banner');

    if (await cookieDialog.isVisible().catch(() => false)) {
        const declineButton = this.page
            .frameLocator('#ifrmCookieBanner')
            .getByRole('button', { name: 'Decline' });

        await declineButton.click();
        await cookieDialog.waitFor({ state: 'hidden' });

        console.log('Cookie banner closed successfully');
    }
}

    private async closePromotionPopup() : Promise<void> {
    //new code to fix issue of popup not closing - Abhijit S 31-12-2026
       const popup = this.page.locator('#fortisOverlay');
    const closeButton = popup.getByRole('button', {name: 'Close'});

    // Wait briefly for the popup to appear
    try {
        await popup.waitFor({state: 'visible',timeout: 5000});

        await closeButton.click();
        await popup.waitFor({ state: 'hidden' });

        console.log('Promotion popup closed successfully');
    } catch (error) {
        if (await popup.isVisible().catch(() => false)) {
            throw error;
        }

        console.log('Promotion popup not present, continuing test...');
    }
    //code ends

        /*trail code
        const popup = this.page.locator('#fortisOverlay');
    const closeButton = popup.locator('.fortis-close');

    try {
        await popup.waitFor({
            state: 'visible',
            timeout: 3000
        });

        await closeButton.click({
            timeout: 5000
        });

        console.log('Promotion popup closed');

    } catch {
        console.log('Promotion popup not present or not closable, continuing test...');
    }
    

// below code is original code
        const closePopup = this.page.locator('#closePopup');
         const closePopup = this.page.locator("//button[@class='fortis-close']");
        // Check if it’s visible
        if (await closePopup.isVisible()) {
            await closePopup.click();
            console.log('Popup closed');
        } else {
            console.log('Popup not present, continuing test...');
        }*/
    }

    async searchAProduct(productName: string) {
        await this.closePromotionPopup(); // to close pop-up if it appears before searching
        await UIActions.Actions.click(this.locators.searchBox);
        await UIActions.Actions.fill(this.locators.searchBox, productName);
        await UIActions.Actions.pressEnter(this.locators.searchBox);
        const result = await UIActions.Actions.isTextPresent(this.page, /Products for ".*"/);
        // expect(result).toBe(true);
    }

    async clickFirstProduct() {
        const productCards = this.page.locator('.productviewstructure .productviewlistItem');
        //Abhijit code changes 
        await expect(productCards.first()).toBeVisible();
        const count = await productCards.count();
        expect(count).toBeGreaterThan(0);
        //await productCards.first().click();
        //Abhijit
        //const count = await this.locators.productCards.count();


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
                product.click()
                break;
            }
        }
        await this.page.waitForLoadState('domcontentloaded');//await this.page.waitForLoadState('networkidle', { timeout: 30000 });
    }

    async hoverOnProfileIcon() {
        await UIActions.Actions.hover(this.locators.loginButton);
    }

    async clickOnProfileIcon() {
        await UIActions.Actions.click(this.locators.loginButton);
    }

    getTooltipGreeting(username: string): Locator {
        return this.page.locator('p', { hasText: `Hi, ${username}` });
    }

    async getErrorMessage(): Promise<string> {
        return await UIActions.Actions.getText(this.locators.errorText, 'Login error message');
    }

    async verifySwitchToGridViewOnMobile() {
        await expect(this.locators.searchViewGridorList).toHaveClass(/product-list-view/);
        await expect(this.locators.searchViewGridorList).not.toHaveClass(/product-grid-view/);

        await this.page.setViewportSize({ width: 390, height: 844 });
        await this.page.waitForTimeout(1000);

        await expect(this.locators.searchViewGridorList).toHaveClass(/product-grid-view/);
        await expect(this.locators.searchViewGridorList).not.toHaveClass(/product-list-view/);
    }

    /*async verifyNewTagAppearsOnAnyProduct() {
        const count = await this.locators.productItems.count();
       for (let i = 0; i < count; i++) {
            const product = this.locators.productItems.nth(i);
            await product.scrollIntoViewIfNeeded();

            const style = await this.locators.newTagDiv.getAttribute('style');
            if (style?.includes('background-image: url("/NewTag.svg")')) {
                expect(style).toContain('background-image: url("/NewTag.svg")');
                return;
            }
        }
        throw new Error('No product with "New" tag found');
    }*/
    
    
   //Added code to select fetured option from dropdown on search page - Abhijit S 31/12/2026
   async SelectOptionfromDropdown(dropdownName: string,optionName: string): Promise<void> {

{
    const dropdown = this.locators[dropdownName];

    // Capture initial product order
    const getProductOrder = async (): Promise<string[]> => {
        const count = await this.locators.productItems.count();
        const names: string[] = [];

        for (let i = 0; i < Math.min(count, 5); i++) {
            names.push(
                (await this.locators.productItems.nth(i).innerText()).trim()
            );
        }

        return names;
    };

    const beforeOrder = await getProductOrder();
    console.log('Before sorting:', beforeOrder);

    // Verify dropdown locator
    console.log('Dropdown locator:', dropdownName);
    console.log('Dropdown count:', await dropdown.count());

    await expect(dropdown).toHaveCount(1, { timeout: 15000 });
    await expect(dropdown).toBeVisible({ timeout: 15000 });

    // Capture dropdown HTML before opening
    console.log(
        'Dropdown HTML before click:',
        await dropdown.evaluate(el => el.outerHTML)
    );

    // Open dropdown
    await dropdown.click();

    await expect(dropdown).toHaveAttribute('aria-expanded', 'true');

    console.log(
        'Dropdown HTML after click:',
        await dropdown.evaluate(el => el.outerHTML)
    );

    // Locate and verify option
    const option = this.page.getByRole('option', {
        name: optionName,
        exact: true
    });

    await expect(option).toBeVisible({ timeout: 10000 });

    console.log('Option before click:', await option.innerText());
    console.log(
        'Option HTML:',
        await option.evaluate(el => el.outerHTML)
    );

    // Select option
    await option.click();

    // Verify dropdown selection and closure
    await expect(dropdown).toContainText(optionName);
    await expect(dropdown).toHaveAttribute('aria-expanded', 'false');

    console.log('Dropdown after selection:', await dropdown.innerText());

    // Verify that product order changes
    await expect.poll(
        async () => JSON.stringify(await getProductOrder()),
        { timeout: 15000, message: 'Product order did not change after sorting' }
    ).not.toBe(JSON.stringify(beforeOrder));

    const afterOrder = await getProductOrder();

    console.log('After sorting:', afterOrder);
    console.log('Product order changed: true');
}

   }

    // Added new method to resolve issue - Abhijit S 10-12-2025
    async verifyNewTagAppearsOnAnyProduct(): Promise<void> {
    const products = this.locators.productItems;
    const count = await products.count();

    console.log(`Total products found: ${count}`);

    for (let i = 0; i < count; i++) {

        const product = products.nth(i);
        const productText = await product.innerText();

        console.log(`Product ${i + 1}: ${productText}`);

        const newTag = product.getByText('NEW!', {exact: true});

        const tagCount = await newTag.count();

        console.log(`Product ${i + 1} NEW! count: ${tagCount}`);

        if (tagCount > 0) {
            await expect(newTag.first()).toBeVisible();

            console.log(`NEW! found on product ${i + 1}`);
            return;
        }
    }

    throw new Error('No product with NEW! tag found');
    }


    async verifyTagAppears(tagText: string) {
        await this.locators.productItems.first().waitFor({ state: 'visible' }); // Abhijit
        const tagLocator = this.locators.productItems.getByText(tagText);
        const count = await tagLocator.count();
        expect(count, `Expected at least one product with tag: ${tagText}`).toBeGreaterThan(0);
    }

    async verifyBrandLogoAndTrademark(brand: string) {
        const count = await this.locators.productItems.count();
        let found = false;

        for (let i = 0; i < count; i++) {
            const product = this.locators.productItems.nth(i);
            await product.scrollIntoViewIfNeeded();

            const logo = product.locator('[data-testid="brand-logo"]');
            const trademark = product.locator(`text=${brand}™`);

            await expect(logo).toBeVisible();
            await expect(trademark).toBeVisible();

            const logoCount = await logo.count();
            const trademarkCount = await trademark.count();
            if (logoCount > 0 && trademarkCount > 0) {
                found = true;
                break;
            }
        }

        expect(found).toBeTruthy();
    }

    async clickFirstProductWithCatalogId(): Promise<string> {
        const count = await this.locators.productItems.count();

        for (let i = 0; i < count; i++) {
            const product = this.locators.productItems.nth(i);
            await product.scrollIntoViewIfNeeded();
            const catalogIdLocator = product.locator('p').nth(2);
            const fullText = await catalogIdLocator.textContent();
            const catalogueIdText = fullText?.replace('Catalog # ', '').trim() ?? '';

            if (catalogueIdText) {
                await product.click();
                await this.page.waitForLoadState('networkidle');
                return catalogueIdText;
            }
        }

        throw new Error('No product with catalog ID found');
    }
}
