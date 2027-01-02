# What each crash does

Written by `python -m crashtests.report`; do not edit by hand.

50 payments in batches of 10. The worker is killed in batch 3, right after the step in the first column, and started again.

## Kafka's timer saves the position, slow batch

Wrong after 2 of 4 crashes.

| Crash after | Payments in the table |
|---|---|
| no crash | correct |
| read the batch | correct |
| timer saves the position | 10 lost |
| write half of the rows | 10 lost |
| commit the rows | correct |

## Kafka's timer saves the position, quick batch

Wrong after 1 of 4 crashes.

| Crash after | Payments in the table |
|---|---|
| no crash | correct |
| read the batch | correct |
| write half of the rows | correct |
| commit the rows | 10 repeated |
| timer saves the position | correct |

## Save the position, then write

Wrong after 2 of 4 crashes.

| Crash after | Payments in the table |
|---|---|
| no crash | correct |
| read the batch | correct |
| save the position | 10 lost |
| write half of the rows | 10 lost |
| commit the rows | correct |

## Write, then save the position

Wrong after 1 of 4 crashes.

| Crash after | Payments in the table |
|---|---|
| no crash | correct |
| read the batch | correct |
| write half of the rows | correct |
| commit the rows | 10 repeated |
| save the position | correct |

## Write by key, then save the position

Wrong after 0 of 4 crashes.

| Crash after | Payments in the table |
|---|---|
| no crash | correct |
| read the batch | correct |
| write half of the rows | correct |
| commit the rows | correct (10 written twice in place) |
| save the position | correct |

## Rows and position in one transaction

Wrong after 0 of 3 crashes.

| Crash after | Payments in the table |
|---|---|
| no crash | correct |
| read the batch | correct |
| write half of the rows | correct |
| commit the rows and the position | correct |
