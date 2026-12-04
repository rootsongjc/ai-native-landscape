# Project detail information architecture

The approved [Figma prototype](https://www.figma.com/design/PwbfapRvwyNJWiy38kjgdZ?node-id=2-27) covers desktop and mobile overview and ecosystem states using HAMi.

- Project identity, description, GitHub and website stay above the content.
- Overview is the default, with the authored introduction, capabilities and use cases. Similar project recommendations close the article.
- Keep the original project header shared by both tabs. On desktop, the left column contains the logo, name, description and metadata pills. The right column contains the circular health score and project links. On mobile, the two columns stack. The info control reveals the four dimensions, analysis date and methodology.
- The overview shows a compact ecosystem map in the desktop sidebar and after the article on mobile. Inbound and outbound arrows show documented direction. Compatibility and co-use share a separately labeled group.
- The ecosystem tab shows the graph on desktop and grouped relationship cards on mobile. Relationship type filters, capability browsing and expansion support exploration. Selecting a graph edge or its keyboard control displays the purpose, conditions and official evidence in the sidebar, or below the explorer on mobile.
- The ecosystem link supports browser history and direct URLs. With scripting disabled, navigation links jump between the server-rendered overview and ecosystem. Every project has an ecosystem tab. Uncurated projects explain that their relationships still need review.

The implementation uses the site's existing typography, color tokens, catalog avatars and live score API. The prototype's example numbers are replaced by real data, and the analysis date is displayed when supplied.
