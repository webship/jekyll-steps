Feature: The static site as a whole
  As the keeper of a site built with Jekyll
  I want every internal link to answer, no request to another site, and a not-found page of its own
  So that the site works for its readers wherever it is served

  Scenario: Every internal link answers
    Given I am on the homepage
    Then every internal link of the static site should answer 200, skipping off-site and fragment-only links

  Scenario: The pages ask no other site
    Given I am on the homepage
    When I go to "/about/"
    And I go to "/2026/05/19/spring-tide/"
    Then the static site should make no outside requests

  Scenario: An address the site does not have
    Given I am on the homepage
    Then a missing static site address should answer 404 with the page "Page not found"
