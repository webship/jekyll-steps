Feature: The static site's feed, sitemap and search-engine data
  As a reader with a feed reader, or a search engine
  I want the site's feed, sitemap and pages to carry the site's own address
  So that every link I follow from them comes back to the site

  Scenario: The feed and the sitemap
    Then the static site's feed should list the posts "The first gale", "The swifts leave", "A spring tide", "Curlews return" and "The first frost" in this order
    And the static site's sitemap should list the address "/about/"
    And the static site's sitemap should list the address "/2026/01/14/the-first-frost/"
    And the static site's sitemap should not list the address "/checks/broken-link/"
    And the static site's sitemap should not list the address "/2026/11/05/a-note-kept-back/"
    And the static site's feed and sitemap should use the site's own address

  Scenario: The canonical address and the structured data of a page and a post
    Given I am on "/about/"
    Then the static site page should have its own canonical address
    And the static site page should carry structured data of type "WebSite"
    And the meta tag should exist with the following attributes:
      | name    | description                                          |
      | content | What the field station is, and who writes its notes. |
    When I go to "/2026/03/02/curlews-return/"
    Then the static site page should have its own canonical address
    And the static site post should carry structured data of type "BlogPosting"
