Analyze original-source/ArtsyTabs-original directory for a Chrome extension.

I want to create a fork of this Extension with minimal changes

Here are the list of changes that I want to make:

1. Extension shows a random art image from nga.gov, but the image size is larger, and it's shown at 100% zoom in the original extension, and so only partial art image is shown inside Chrome New tab. I want to modify it so that regardless of the original art image dimensions, it is always shown in a way that the entire image is visible in a single fold (of chrome new tab) without scrolling, on the left side.

2. There should be an option to show additional metadata on the right side of the new tab, as listed below:

- Button to open High Resolution Image URL in a new tab (in case user wants to visualize by zooming in and out)
- Button to download high resolution image
- Attribution hyperlink to NGA.gov's page for this artwork
- Title
- Year Created
- Creator Name
- Creator Description
- Inscriptions & Marks
- Medium

Some metadata is available in the original Chrome extension via google-sheets based database, which we will keep intact. Remaining data will be fetched from @master.csv by referencing using artwork id (from original database) as a search key in master.csv
