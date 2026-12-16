/* HUSTLBRK contract generator — template + fill-in logic.
   IS_REVIEWED: flip to true once the wording below has actually been
   checked by a lawyer. While false, every generated agreement carries
   a visible draft warning (on screen AND on the printed/PDF copy) so
   an unreviewed draft can't accidentally go out looking final. */
window.HB_CONTRACT = {
  IS_REVIEWED: false,

  render: function (f) {
    // f: { investorName, amount, investDate, repayDate, returnAmt, totalAmt, generatedAt }
    var naira = function (n) { return '₦' + Math.round(n).toLocaleString('en-NG'); };
    var warn = this.IS_REVIEWED ? '' :
      '<div class="ct-warn"><strong>DRAFT — not yet reviewed by a lawyer.</strong> Do not send this to an investor until the wording below (especially sections 7 and 8) has been checked and completed.</div>';

    return warn + '<div class="ct-doc">' +
      '<h1>HUSTLBRK Investment &amp; Repayment Agreement</h1>' +
      '<p class="ct-meta">Prepared ' + f.generatedAt + '</p>' +

      '<p>This Agreement is made on <strong>' + f.investDate + '</strong> between:</p>' +
      '<p>(1) HUSTLBRK, a project operated by <span class="ct-flag">[BLACC Universal — confirm exact registered name/structure]</span> (“HUSTLBRK”), and<br>' +
      '(2) <strong>' + f.investorName + '</strong> (“the Investor”),<br>' +
      'together “the Parties.”</p>' +

      '<h2>1. The Investment</h2>' +
      '<p>The Investor agrees to provide HUSTLBRK with the sum of <strong>' + naira(f.amount) + '</strong> (“the Principal”) on ' + f.investDate + ', by bank transfer, to be used toward HUSTLBRK’s event operations as described to the Investor.</p>' +

      '<h2>2. Nature of the Arrangement</h2>' +
      '<p>This is a financing arrangement, not an equity investment. The Investor receives no ownership, equity, shares or management rights in HUSTLBRK or BLACC Universal under this Agreement.</p>' +

      '<h2>3. Term</h2>' +
      '<p>The term of this Agreement is six (6) months, beginning ' + f.investDate + ' and ending <strong>' + f.repayDate + '</strong>.</p>' +

      '<h2>4. Return and Repayment</h2>' +
      '<p>HUSTLBRK agrees to repay the Investor the Principal in full, together with a fixed return of 15% of the Principal, calculated once over the Term (not monthly, not compounding).</p>' +
      '<table class="ct-table"><tr><td>Principal</td><td>' + naira(f.amount) + '</td></tr>' +
      '<tr><td>Return (15%)</td><td>' + naira(f.returnAmt) + '</td></tr>' +
      '<tr><td><strong>Total due on ' + f.repayDate + '</strong></td><td><strong>' + naira(f.totalAmt) + '</strong></td></tr></table>' +

      '<h2>5. Reporting</h2>' +
      '<p>HUSTLBRK will provide the Investor with periodic updates on the business during the Term, and will keep a clear, separate record of amounts received from and owed to the Investor.</p>' +

      '<h2>6. Risk</h2>' +
      '<p>The Investor acknowledges that this is a risk-bearing arrangement in an early-stage business, that repayment is not guaranteed or insured by any third party, and that HUSTLBRK’s ability to repay depends on the performance of its events business.</p>' +

      '<h2>7. If Repayment Is Delayed <span class="ct-flag">[needs your decision + legal review]</span></h2>' +
      '<p class="ct-flagp">Not yet defined: what happens if HUSTLBRK can’t repay by ' + f.repayDate + ' — e.g. a grace period, a revised schedule, or interest on the late amount. Decide this and have it checked before using this agreement for real.</p>' +

      '<h2>8. Governing Law and Disputes <span class="ct-flag">[needs legal review]</span></h2>' +
      '<p class="ct-flagp">Not yet defined: governing law/jurisdiction and how a disagreement between the Parties would be resolved.</p>' +

      '<h2>9. Entire Agreement</h2>' +
      '<p>This Agreement, together with any signed amendment, is the entire agreement between the Parties regarding this investment and supersedes any prior discussion.</p>' +

      '<div class="ct-sign">' +
      '<div><span class="ct-sign__line"></span><p>For HUSTLBRK &mdash; <span class="ct-flag">[name / role]</span><br>Date: ______________</p></div>' +
      '<div><span class="ct-sign__line"></span><p>' + f.investorName + ' (Investor)<br>Date: ______________</p></div>' +
      '</div>' +
      '</div>';
  }
};
