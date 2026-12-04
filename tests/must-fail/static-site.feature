@must-fail
Feature: Assertions that must fail on the demo site
  Each scenario asserts something that is not true of the demo site: its last step must fail with the message its
  description announces, and a hint. tests/check-must-fail.js runs them.

  Scenario: A listing in another order
    Fails with: The static site lists "The first gale", "The swifts leave", "A spring tide" on this page
    Given I am on the homepage
    Then the static site should list the posts "A spring tide", "The swifts leave" and "The first gale" in this order

  Scenario: No pager link past the last page
    Fails with: The static site's pager has no link to older posts on this page.
    Given I am on "/page2/"
    When I follow the static site's pager to older posts

  Scenario: The wrong page count
    Fails with: The static site's pager says "Page 1 of 2 Older notes", not page 1 of 3.
    Given I am on the homepage
    Then the static site's pager should say page 1 of 3

  Scenario: The wrong number of posts in all
    Fails with: The static site lists 5 post(s) in all, on 2 page(s)
    Given I am on the homepage
    Then the static site should list 6 posts in all

  Scenario: A post that is not on this page of the listing
    Fails with: The static site lists no post "The first frost" on this page
    Given I am on the homepage
    When I open the static site post "The first frost"

  Scenario: The wrong date of a post
    Fails with: The static site post is dated "2026-01-14T09:00:00+00:00", not 2026-01-15.
    Given I am on "/2026/01/14/the-first-frost/"
    Then the static site post should be dated "2026-01-15"

  Scenario: A published post said to be unpublished
    Fails with: The static site publishes the post "The first frost": the listing lists it (/page2/); the feed holds it.
    Given I am on the homepage
    Then the static site should not publish the post "The first frost"

  Scenario: A published post at its address
    Fails with: The static site publishes the post "Curlews return": its address /2026/03/02/curlews-return/ answers 200
    Given I am on the homepage
    Then the static site should not publish the post "Curlews return" at "/2026/03/02/curlews-return/"

  Scenario: An unpublished post said to be published
    Fails with: The static site does not publish the post "A note kept back": its address /2026/11/05/a-note-kept-back/ answers 404; no page of the listing lists it; the feed does not hold it.
    Given I am on the homepage
    Then the static site should publish the post "A note kept back" at "/2026/11/05/a-note-kept-back/"

  Scenario: The feed in another order
    Fails with: The static site's feed lists "The first gale", "The swifts leave", "A spring tide", "Curlews return", "The first frost", not "The first frost"
    Given I am on the homepage
    Then the static site's feed should list the post "The first frost"

  Scenario: A page left out of the sitemap
    Fails with: The static site's sitemap does not list the address /checks/broken-link/
    Given I am on the homepage
    Then the static site's sitemap should list the address "/checks/broken-link/"

  Scenario: A post in the sitemap said to be out of it
    Fails with: The static site's sitemap lists the address /about/
    Given I am on the homepage
    Then the static site's sitemap should not list the address "/about/"

  Scenario: A post without the structured data of a page
    Fails with: The static site page carries structured data of the type(s) BlogPosting, not WebSite.
    Given I am on "/2026/01/14/the-first-frost/"
    Then the static site page should carry structured data of type "WebSite"

  Scenario: A broken internal link
    Fails with: 1 internal link(s) of the static site do not answer 200: /2026/02/30/no-such-note/ (404), linked from /checks/broken-link/
    Given I am on "/checks/broken-link/"
    Then every internal link of the static site should answer 200, skipping off-site and fragment-only links

  Scenario: A picture from another address
    Fails with: The static site's pages asked 1 address(es) outside
    Given I am on "/checks/outside-request/"
    Then the static site should make no outside requests

  Scenario: A missing address with another page
    Fails with: The static site answered
    Given I am on the homepage
    Then a missing static site address should answer 404 with the page "Nothing here"

  @other-address
  Scenario: The feed and the sitemap on another address
    Fails with: The static site's feed and sitemap carry the address http://127.0.0.1:
    Given I am on the homepage
    Then the static site's feed and sitemap should use the site's own address

  @other-address
  Scenario: The canonical address on another address
    Fails with: The static site page names http://127.0.0.1:
    Given I am on "/about/"
    Then the static site page should have its own canonical address

  @unreachable
  Scenario: A site that does not answer
    Fails with: The static site did not answer at /feed.xml (its feed)
    Then the static site's feed should list the post "The first frost"
