/* HUSTLBRK contract generator — template + fill-in logic.
   IS_REVIEWED: true once a lawyer has checked the current wording
   (confirmed 16 Dec 2026, covering sections 6, 7 and 8; the investor-
   priority and fixed-repayment-date paragraphs added to section 6,
   section 7 reworded to drop the delayed-repayment language in favour
   of a flat reserve-fund guarantee, and section 8's venue widened from
   Oyo State to any competent Nigerian court, all made 18 Dec 2026
   under the same lawyer's advisement, per Bemshima, so the flag was
   left true). If the wording below changes again without that cover, flip
   this back to false until the new version has been reviewed too —
   the draft warning returns automatically. */
window.HB_CONTRACT = {
  IS_REVIEWED: true,

  // Generic, placeholder-filled version shown to anyone on the public
  // invest page — same wording as a real agreement, no investor's real
  // name, amount or dates in it. Reuses render() so the two can never
  // drift apart.
  renderSample: function () {
    return this.render({
      investorName: '[Investor Name]',
      amount: null,
      investDate: '[Investment Date]',
      repayDate: '[Repayment Date — first of the month after the six-month mark]',
      returnAmt: null,
      totalAmt: null,
      generatedAt: '[Date Prepared]'
    });
  },

  render: function (f) {
    // f: { investorName, amount, investDate, repayDate, returnAmt, totalAmt, generatedAt }
    var naira = function (n) { return n == null ? '[amount]' : '₦' + Math.round(n).toLocaleString('en-NG'); };
    var warn = this.IS_REVIEWED ? '' :
      '<div class="ct-warn"><strong>Sections 6, 7 and 8 are new wording, not yet reviewed by a lawyer.</strong> Sections 1–5 and 9 reflect the terms already reviewed. Hold off sending this to an investor until a lawyer has seen the current version of 6, 7 and 8.</div>';

    return warn + '<div class="ct-doc">' +
      '<h1>HUSTLBRK Investment &amp; Repayment Agreement</h1>' +
      '<p class="ct-meta">Prepared ' + f.generatedAt + '</p>' +

      '<p>This Agreement is made on <strong>' + f.investDate + '</strong> between:</p>' +
      '<p>(1) HUSTLBRK, a project operated by BLACC Universal Collective Ltd. (“HUSTLBRK”), and<br>' +
      '(2) <strong>' + f.investorName + '</strong> (“the Investor”),<br>' +
      'together “the Parties.”</p>' +

      '<h2>1. The Investment</h2>' +
      '<p>The Investor agrees to provide HUSTLBRK with the sum of <strong>' + naira(f.amount) + '</strong> (“the Principal”) on ' + f.investDate + ', by bank transfer, to be used toward HUSTLBRK’s event operations as described to the Investor.</p>' +

      '<h2>2. Nature of the Arrangement</h2>' +
      '<p>This is a financing arrangement, not an equity investment. The Investor receives no ownership, equity, shares or management rights in HUSTLBRK or BLACC Universal under this Agreement.</p>' +

      '<h2>3. Term</h2>' +
      '<p>The term of this Agreement begins on ' + f.investDate + ' and runs for six (6) months. Repayment falls due on the first day of the month that follows the six-month mark — for this Agreement, that date is <strong>' + f.repayDate + '</strong>.</p>' +

      '<h2>4. Return and Repayment</h2>' +
      '<p>HUSTLBRK agrees to repay the Investor the Principal in full, together with a fixed return of 15% of the Principal, calculated once over the Term (not monthly, not compounding).</p>' +
      '<table class="ct-table"><tr><td>Principal</td><td>' + naira(f.amount) + '</td></tr>' +
      '<tr><td>Return (15%)</td><td>' + naira(f.returnAmt) + '</td></tr>' +
      '<tr><td><strong>Total due on ' + f.repayDate + '</strong></td><td><strong>' + naira(f.totalAmt) + '</strong></td></tr></table>' +

      '<h2>5. Reporting</h2>' +
      '<p>HUSTLBRK will provide the Investor with periodic updates on the business during the Term, and will keep a clear, separate record of amounts received from and owed to the Investor.</p>' +

      '<h2>6. Repayment Guarantee &amp; Investor Priority</h2>' +
      '<p>Repayment of the Principal and the 15% Return under this Agreement is <strong>not contingent on the performance of HUSTLBRK’s events business</strong>. Whether or not those events generate the revenue anticipated, HUSTLBRK is obligated to repay the Investor the full Total due set out in Section 4, on or before the date given in Section 3. HUSTLBRK bears the business risk of this arrangement; the Investor does not.</p>' +
      '<p>Repayment falls due strictly on the date given in Section 3, not before. HUSTLBRK retains sole discretion to repay the Investor ahead of that date where its events business has generated sufficient profit sooner than anticipated, but is under no obligation to do so, and the Investor may not demand repayment before the date given in Section 3.</p>' +
      '<p>Repayment of the Investor under this Agreement takes strict priority over any drawing, profit distribution or discretionary reinvestment by the Principal or BLACC Universal Collective Ltd. out of HUSTLBRK’s revenue. HUSTLBRK will not apply funds to founder drawings, profit distributions or discretionary reinvestment ahead of settling amounts owed to the Investor under this Agreement.</p>' +

      '<h2>7. Reserve Fund Guarantee</h2>' +
      '<p>HUSTLBRK maintains a dedicated reserve fund, held separately from event operating funds and earmarked specifically to ensure the Principal and Return are paid to the Investor in full on the date given in Section 3, regardless of individual event performance. This reserve exists precisely so that there is no delay in repayment.</p>' +

      '<h2>8. Governing Law and Disputes</h2>' +
      '<p>This Agreement is governed by the laws of the Federal Republic of Nigeria. Any dispute arising from this Agreement will first be discussed in good faith between the Parties; if not resolved within thirty (30) days, either Party may refer it to a court of competent jurisdiction in Nigeria.</p>' +

      '<h2>9. Entire Agreement</h2>' +
      '<p>This Agreement, together with any signed amendment, is the entire agreement between the Parties regarding this investment and supersedes any prior discussion.</p>' +

      '<div class="ct-sign">' +
      '<div><span class="ct-sign__line"></span><p>For HUSTLBRK &mdash; <span class="ct-flag">[name / role]</span><br>Date: ______________</p></div>' +
      '<div><span class="ct-sign__line"></span><p>' + f.investorName + ' (Investor)<br>Date: ______________</p></div>' +
      '</div>' +
      '</div>';
  }
};
