Feature: The static site's listing of posts
  As a reader of a site built with Jekyll
  I want its home page to list the posts, newest first, a few to a page
  So that I can page through them and open one

  Background:
    Given I am on the homepage

  Scenario: The home page lists the newest posts and pages to the older ones
    Then the static site should list the posts "The first gale", "The swifts leave" and "A spring tide" in this order
    And the static site's pager should say page 1 of 2
    When I follow the static site's pager to older posts
    Then the static site should list the posts "Curlews return" and "The first frost" in this order
    And the static site's pager should say page 2 of 2
    When I follow the static site's pager to newer posts
    Then I should be on the homepage
    And the static site should list the posts "The first gale", "The swifts leave" and "A spring tide" in this order
    And the static site should list 5 posts in all

  Scenario: A post opened from the listing
    When I follow the static site's pager to older posts
    And I open the static site post "The first frost"
    Then the url should match "/2026/01/14/the-first-frost/"
    And the static site post should be dated "2026-01-14"
    And I should see "The meadow was white at seven"
