Feature: What the static site publishes
  As the writer of a site built with Jekyll
  I want my drafts, my posts dated in the future and my posts marked published: false kept off the site
  So that only what I mean to publish is published

  Scenario: The published posts are at their addresses, in the listing and in the feed
    Then the static site should publish the post "The first frost" at "/2026/01/14/the-first-frost/"
    And the static site should publish the post "The first gale" at "/2026/10/23/first-gale/"

  Scenario: A draft, a future post and an unpublished post are nowhere
    Then the static site should not publish the draft "A draft about the heron"
    And the static site should not publish the future post "A note from the future" at "/2099/01/01/a-note-from-the-future/"
    And the static site should not publish the post "A note kept back" at "/2026/11/05/a-note-kept-back/"
