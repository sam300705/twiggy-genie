# Study the implementation

Start with a single order. For each row follow the input, locate the function and predict an observable result before running the associated test.

| Code | Input → output | What can go wrong |
|---|---|---|
| server/integration/setup.ts | migrate and seed → versioned tables and validated catalog | Wrong DB, missing schema privileges or wrong working directory |
| server/integration/index.ts | createApp plus chatRouter → Express server | Missing build or incorrect trusted origin |
| server/auth/index.ts | issue and authenticate → token then owner | Expired, revoked or invalid credentials |
| server/catalog/index.ts | discover and assess → eligible dishes and reasons | Missing data, closed restaurant or incorrect destination |
| server/commerce/index.ts | call and execute → committed result | Stale revision, changed quote, foreign or expired review |
| server/mcp/index.ts | mcp → tools/list and tools/call | Wrong headers, tool arguments or ownership |
| server/agent/plan.ts | constraints → predicates | Money and minutes confused, ambiguous references |
| server/agent/chat.ts | turn → tool activity, bill or clarification | Multiple matches, dropped stream or stale context |
| server/agent/provider.ts | suggest → optional search keyword | Quota exhausted or malformed response |
| web/src/api.ts and Shop.tsx | stream and commit → view state | Split UTF-8 frames or stale review |
| eval/run.ts and practice.ts | customer profiles → measured assertions | Missing coverage or misclassified partial result |

**Hinglish explanation.** “Dish ka naam same ho sakta hai, ID alag hai. Pehle server se bill dikhao. Cart badla toh purani approval dobara use nahi hogi. ₹2,000 se zyada hai toh doosra click bhi chahiye.” Explain precisely which server checks enforce each sentence.

## 100 code questions

Use the linked source and tests as the answer key. For each question point to a function, describe its input and output and demonstrate one failure path.

### Boot and storage · server/db/index.ts 

1. Why run migrations twice?
2. What serializes concurrent setup?
3. How does seed validate IDs?
4. How many dishes belong to each store?
5. Where are descriptions removed?
6. What fields live outside JSONB?
7. Why use a pool?
8. How does tx handle errors?
9. Which fields preserve customer history?
10. What would schema version two require?

### Identity · server/auth/index.ts 

11. What does signup validate?
12. Which password function is used?
13. How are long passwords handled?
14. How is bearer entropy generated?
15. Why store digests?
16. Where is expiry checked?
17. How does logout revoke a session?
18. How do evaluator accounts differ?
19. Which filters are enumerated?
20. Where is the authenticated owner established?

### Discovery · server/catalog/index.ts 

21. How does city scope affect search?
22. Why is get_menu different?
23. How is travel rounded?
24. What happens to missing allergen metadata?
25. How is Jain eligibility established?
26. What happens with egg and veg?
27. How is a closed store represented?
28. How does cursor pagination work?
29. How does name normalization work?
30. Why can two dishes share a label?

### Cart · server/commerce/index.ts 

31. How does add differ from set?
32. How do you remove a line?
33. What prevents a silent store switch?
34. Which lock protects edits?
35. Where is revision compared?
36. How does the budget become sticky?
37. Why calculate in paise?
38. What makes a swap atomic?
39. How are duplicate request IDs handled?
40. How do you prove rollback?

### Checkout · server/commerce/index.ts 

41. What does a snapshot contain?
42. Why digest the challenge?
43. What makes preview expire?
44. Which checks detect a changed destination?
45. Why reprice under lock?
46. What happens at exactly ₹2,000?
47. What rotates the high-value challenge?
48. What prevents parallel placement?
49. What determines delivery status?
50. What defines the cancellation cutoff?

### Transport · server/mcp/index.ts 

51. Which eight tools are listed?
52. What does initialize negotiate?
53. Why use stateless HTTP?
54. Where does authorization occur?
55. What does isError mean?
56. Why return JSON and text?
57. How is the output schema built?
58. What closes the SDK server?
59. Which origin is trusted?
60. Why reject a model-supplied owner?

### Planner · server/agent/chat.ts 

61. Where does a turn start?
62. What persists across requests?
63. What is an ambiguous antecedent?
64. Why can yes never place an order?
65. Which events reflect committed changes?
66. How does a bill get bound to chat?
67. When does a new search invalidate a review?
68. How does the model propose a keyword?
69. How are tool calls bounded?
70. What happens after a timeout?

### Browser · web/src/Shop.tsx 

71. Where is a token kept?
72. What happens on reload?
73. How does a busy ref help?
74. How is the cart refreshed?
75. Which code restores focus?
76. How are mobile dialogs rendered?
77. Why split frames after decoding?
78. What happens without done?
79. How are two confirmations presented?
80. How do recommendation buttons select IDs?

### Evaluation · eval/practice.ts 

81. How do we create fresh profiles?
82. How is test data isolated?
83. Why separate a partial case?
84. How are latency percentiles calculated?
85. Which practice checks need database access?
86. How is a service restart tested?
87. What does the quota simulation prove?
88. Why is cost unknown?
89. What could hide a false positive?
90. How do you reproduce a failed case?

### Operations · docs/DEPLOYMENT.md 

91. What does readiness prove?
92. What can a health check miss?
93. Which dependencies are needed at runtime?
94. Why restrict outbound URLs?
95. How can a reverse proxy break streams?
96. What happens during cold starts?
97. Why isolate a preview database?
98. What evidence proves a live release?
99. Which values must stay out of Git?
100. How would you roll back a failed deployment?
